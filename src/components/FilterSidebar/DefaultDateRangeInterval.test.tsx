import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import { useUserSettingsContext } from '../../pages/focus-records/useUserSettingsContext';
import { makeUserSettings } from '../../test-utils/fixtures';
import { renderWithApp } from '../../test-utils/render';
import DefaultDateRangeInterval from './DefaultDateRangeInterval';

// The app only shows this in a pop-up, opened after settings have loaded
const AfterSettingsLoad = () =>
	useUserSettingsContext().isLoadingGetUserSettings ? null : <DefaultDateRangeInterval />;

let settings: Record<string, unknown>;
let saved: Record<string, unknown>[];

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 7, 12) });
	settings = {};
	saved = [];
	server.use(
		http.get(`${API_URL}/user-settings`, () => HttpResponse.json(makeUserSettings(settings))),
		http.put(`${API_URL}/user-settings/edit`, async ({ request }) => {
			const changes = (await request.json()) as Record<string, unknown>;
			saved.push(changes);
			settings = { ...settings, ...changes };
			return HttpResponse.json(makeUserSettings(settings));
		})
	);
});

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('DefaultDateRangeInterval', () => {
	it('shows the saved interval and saves a new one', async () => {
		settings = { defaultDateRangeInterval: 'Month' };
		renderWithApp(<AfterSettingsLoad />);
		fireEvent.click(await screen.findByRole('button', { name: 'Select option, currently: Month' }));
		fireEvent.click(screen.getByRole('option', { name: 'Week' }));
		await waitFor(() => expect(saved).toEqual([{ defaultDateRangeInterval: 'Week' }]));
		await screen.findByRole('button', { name: 'Select option, currently: Week' });
	});

	it('asks for a start date only for Custom, and saves the chosen day', async () => {
		renderWithApp(<AfterSettingsLoad />);
		fireEvent.click(await screen.findByRole('button', { name: 'Select option, currently: All' }));
		expect(screen.queryByText('Custom Start Date')).toBeNull();
		fireEvent.click(screen.getByRole('option', { name: 'Custom' }));
		await screen.findByText('Custom Start Date');
		expect(screen.queryByRole('button', { name: /^End date/ })).toBeNull();

		click(/^Start date/);
		click('January 2, 2026');
		click('Ok');
		await waitFor(() => expect(saved).toHaveLength(2));
		const day = new Date(saved[1].defaultCustomStartDate as string);
		expect([day.getFullYear(), day.getMonth(), day.getDate()]).toEqual([2026, 0, 2]);
	});

	it('shows the start date saved earlier', async () => {
		const defaultCustomStartDate = new Date(2025, 10, 3, 12).toISOString();
		settings = { defaultDateRangeInterval: 'Custom', defaultCustomStartDate };
		renderWithApp(<AfterSettingsLoad />);
		await screen.findByRole('button', { name: 'Start date: November 3, 2025' });
	});
});
