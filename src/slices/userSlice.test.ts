import { describe, expect, it, vi } from 'vitest';
import { USER_TOKEN } from '../test-utils/render';

// The slice reads the browser's storage once, when the app starts, so each test starts it again
const startApp = async () => {
	vi.resetModules();
	return (await import('./userSlice')).default(undefined, { type: 'start' });
};

describe('opening the app', () => {
	it('is still logged in when the browser has a token', async () => {
		localStorage.setItem('token', USER_TOKEN);
		expect(await startApp()).toEqual({ user: null, token: USER_TOKEN, isLoggedIn: true });
	});

	it('is logged out without one', async () => {
		expect(await startApp()).toEqual({ user: null, token: null, isLoggedIn: false });
	});
});
