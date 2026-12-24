import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import { makeUserSettings } from '../../test-utils/fixtures';
import { renderWithApp } from '../../test-utils/render';
import UiThemeList from './UiThemeList';
import { UI_THEMES } from './uiThemes';

const themeButton = (name: RegExp) => screen.getByRole('button', { name });

describe('the theme picker', () => {
	beforeEach(() => localStorage.clear());

	it('shows every theme with its own picture, and marks the saved one', async () => {
		const settings = makeUserSettings({ theme: { uiTheme: 'bf1' } });
		server.use(http.get(`${API_URL}/user-settings`, () => HttpResponse.json(settings)));
		const { container } = renderWithApp(<UiThemeList />);

		await waitFor(() => expect(themeButton(/^Smoke .*Selected/).getAttribute('aria-pressed')).toBe('true'));
		expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(1);
		const pictures = [...container.querySelectorAll('img')].map((img) => img.getAttribute('src'));
		expect(pictures).toHaveLength(UI_THEMES.length);
		UI_THEMES.forEach(({ key }, i) => expect(pictures[i]).toContain(key));
	});

	it('saves the picked theme and keeps the other theme settings', async () => {
		let saved = makeUserSettings({ theme: { uiTheme: 'default', color: 'green-500' } });
		let body: unknown;
		server.use(
			http.get(`${API_URL}/user-settings`, () => HttpResponse.json(saved)),
			http.put(`${API_URL}/user-settings/edit`, async ({ request }) => {
				body = await request.json();
				saved = { ...saved, ...(body as object) };
				return HttpResponse.json(saved);
			})
		);
		renderWithApp(<UiThemeList />);
		await waitFor(() => expect(themeButton(/^Minimal/).getAttribute('aria-pressed')).toBe('true'));

		fireEvent.click(themeButton(/^Neon Cave/));
		await waitFor(() => expect(body).toEqual({ theme: { uiTheme: 'neon-cave', color: 'green-500' } }));
		await waitFor(() => expect(themeButton(/^Neon Cave/).getAttribute('aria-pressed')).toBe('true'));
	});
});
