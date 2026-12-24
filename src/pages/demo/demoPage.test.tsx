import { waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import store from '../../store/store';
import { makeUser } from '../../test-utils/fixtures';
import { GUEST_TOKEN, renderWithApp, USER_TOKEN } from '../../test-utils/render';
import { getTestUrl } from '../../test-utils/testUrl';
import Page from './+Page';

describe('the demo link', () => {
	let guestLogins: number;
	const answer = (response: () => Response) =>
		server.use(
			http.post(`${API_URL}/users/guest`, () => {
				guestLogins++;
				return response();
			})
		);

	beforeEach(() => {
		guestLogins = 0;
		answer(() => HttpResponse.json({ token: GUEST_TOKEN, user: makeUser() }));
	});

	it('logs in as a guest and opens the stats page', async () => {
		renderWithApp(<Page />, { url: '/demo', token: null });
		await waitFor(() => expect(getTestUrl()).toBe('/stats/overview'));
		expect(guestLogins).toBe(1);
		expect(store.getState().user.token).toBe(GUEST_TOKEN);
	});

	it('keeps someone who is already logged in on their own account', async () => {
		renderWithApp(<Page />, { url: '/demo' });
		await waitFor(() => expect(getTestUrl()).toBe('/stats/overview'));
		expect(guestLogins).toBe(0);
		expect(store.getState().user.token).toBe(USER_TOKEN);
	});

	it('goes to the login page when the demo is not available', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		answer(() => HttpResponse.json({ message: 'Guest mode is not available right now' }, { status: 404 }));
		renderWithApp(<Page />, { url: '/demo', token: null });
		await waitFor(() => expect(getTestUrl()).toBe('/login'));
		expect(store.getState().user.token).toBeNull();
	});
});
