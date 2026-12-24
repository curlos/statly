import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../mocks/handlers';
import { server } from '../mocks/server';
import store from '../store/store';
import { makeUser } from '../test-utils/fixtures';
import { renderWithApp, USER_TOKEN } from '../test-utils/render';
import { getTestUrl } from '../test-utils/testUrl';
import UserForm from './UserForm';

let sent: { path: string; body: Record<string, unknown> }[];
let answer: () => Response | Promise<Response>;

beforeEach(() => {
	vi.spyOn(console, 'error').mockImplementation(() => undefined);
	sent = [];
	answer = () => HttpResponse.json({ token: USER_TOKEN, user: makeUser() });
	server.use(
		http.post(`${API_URL}/users/*`, async ({ request }) => {
			sent.push({
				path: new URL(request.url).pathname,
				body: (await request.json()) as Record<string, unknown>,
			});
			return answer();
		})
	);
});

const open = (mode: 'login' | 'register') =>
	renderWithApp(<UserForm mode={mode} />, { url: mode === 'login' ? '/login' : '/signup', token: null });
const fill = (values: Record<string, string>) =>
	Object.entries(values).forEach(([label, value]) =>
		fireEvent.change(screen.getByLabelText(label), { target: { value } })
	);
const submit = () => fireEvent.click(screen.getByRole('button'));

const LOGIN = { Email: 'john@test.com', Password: 'x' };
const SIGNUP = {
	Name: 'John',
	Email: 'john@test.com',
	Password: 'Password1!',
	'Confirm Password': 'Password1!',
};

describe('logo', () => {
	it.each([
		['a dark theme', 'steel-amber', 'dark', '/logo-dark.svg'],
		['a light theme, even in dark mode', 'sunshine', 'dark', '/logo-light.svg'],
		['Minimal in light mode', 'default', 'light', '/logo-light.svg'],
	])('fits %s', (_name, uiTheme, colorMode, logo) => {
		localStorage.setItem('ui-theme', uiTheme);
		localStorage.setItem('color-mode', colorMode);
		open('login');
		expect(screen.getByAltText('Statly logo').getAttribute('src')).toBe(logo);
	});
});

describe('button color', () => {
	it.each(['login', 'register'] as const)("uses the theme's color in the %s form", (mode) => {
		localStorage.setItem('ui-theme', 'steel-amber');
		open(mode);
		expect(screen.getByRole('button').className).toContain('bg-[var(--theme-color)]');
		expect(document.documentElement.style.getPropertyValue('--theme-color')).toBe('#F2A93B');
	});
});

describe('login', () => {
	it.each([
		['no email', { Email: '' }, 'Email is required'],
		['an email that is not one', { Email: 'john@test' }, 'Please enter a valid email address'],
		['no password', { Password: '' }, 'Password is required'],
	])('explains what is wrong with %s, and sends nothing', async (_name, wrong, message) => {
		open('login');
		fill({ ...LOGIN, ...wrong });
		submit();
		expect(await screen.findByText(message)).toBeTruthy();
		expect(sent).toEqual([]);
	});

	it('logs in and opens the stats page', async () => {
		open('login');
		fill(LOGIN);
		submit();
		await waitFor(() => expect(getTestUrl()).toBe('/stats/overview'));
		expect(sent).toEqual([{ path: '/users/login', body: { email: 'john@test.com', password: 'x' } }]);
		expect(store.getState().user).toEqual({ user: makeUser(), token: USER_TOKEN, isLoggedIn: true });
		expect(localStorage.getItem('token')).toBe(USER_TOKEN);
	});

	it('shows the error from the server, and lets you try again', async () => {
		answer = () => HttpResponse.json({ message: 'Invalid email or password' }, { status: 401 });
		open('login');
		fill(LOGIN);
		submit();
		expect(await screen.findByText('Invalid email or password')).toBeTruthy();
		expect(getTestUrl()).toBe('/login');
		expect(store.getState().user.token).toBeNull();

		answer = () => HttpResponse.json({ token: USER_TOKEN, user: makeUser() });
		submit();
		await waitFor(() => expect(getTestUrl()).toBe('/stats/overview'));
		expect(screen.queryByText('Invalid email or password')).toBeNull();
	});

	it('says to wait after too many tries', async () => {
		const message = 'Too many tries. Please wait 15 minutes and try again.';
		answer = () => HttpResponse.json({ message }, { status: 429 });
		open('login');
		fill(LOGIN);
		submit();
		expect(await screen.findByText(message)).toBeTruthy();
		expect(getTestUrl()).toBe('/login');
	});

	it('shows an error when the server cannot be reached', async () => {
		answer = () => HttpResponse.error();
		open('login');
		fill(LOGIN);
		submit();
		expect(await screen.findByText('An error occurred. Please try again.')).toBeTruthy();
	});

	it("can't be sent twice while waiting for the server", async () => {
		let finish: () => void = () => undefined;
		const waiting = new Promise<void>((resolve) => (finish = resolve));
		answer = async () => {
			await waiting;
			return HttpResponse.json({ token: USER_TOKEN, user: makeUser() });
		};
		open('login');
		fill(LOGIN);
		const isDisabled = () => (screen.getByRole('button') as HTMLButtonElement).disabled;
		expect(isDisabled()).toBe(false);
		submit();
		await waitFor(() => expect(isDisabled()).toBe(true));
		submit();
		finish();
		await waitFor(() => expect(isDisabled()).toBe(false));
		expect(sent).toHaveLength(1);
	});
});

describe('signup', () => {
	it.each([
		['no name', { Name: '' }, 'Name is required'],
		['a name of only spaces', { Name: '   ' }, 'Name cannot be empty or only whitespace'],
		['an email that is not one', { Email: 'john@test' }, 'Please enter a valid email address'],
		['a short password', { Password: 'Pass1!x' }, 'Password must be at least 8 characters long'],
		['no lowercase letter', { Password: 'PASSWORD1!' }, 'Password must contain at least one lowercase letter'],
		['no uppercase letter', { Password: 'password1!' }, 'Password must contain at least one uppercase letter'],
		['no number', { Password: 'Password!!' }, 'Password must contain at least one number'],
		[
			'no special character',
			{ Password: 'Password11' },
			'Password must contain at least one special character (@$!%*?&)',
		],
		['no second password', { 'Confirm Password': '' }, 'Please confirm your password'],
		['a different second password', { 'Confirm Password': 'Password2!' }, 'Passwords do not match'],
	])('explains what is wrong with %s, and sends nothing', async (_name, wrong, message) => {
		open('register');
		fill({ ...SIGNUP, ...wrong });
		submit();
		expect(await screen.findByText(message)).toBeTruthy();
		expect(sent).toEqual([]);
	});

	it.each([
		['dark', false],
		['light', true],
	])('creates a %s account like the device, logs in and opens the stats page', async (colorMode, prefersLight) => {
		vi.spyOn(window, 'matchMedia').mockImplementation(
			(query) =>
				({
					matches: prefersLight && query.includes('light'),
					addEventListener: () => undefined,
					removeEventListener: () => undefined,
				}) as unknown as MediaQueryList
		);
		open('register');
		fill(SIGNUP);
		submit();
		await waitFor(() => expect(getTestUrl()).toBe('/stats/overview'));
		expect(sent).toHaveLength(1);
		expect(sent[0].path).toBe('/users/register');
		expect(sent[0].body).toMatchObject({
			name: 'John',
			email: 'john@test.com',
			password: 'Password1!',
			colorMode,
		});
		expect(store.getState().user.token).toBe(USER_TOKEN);
	});

	it('shows the error from the server', async () => {
		answer = () => HttpResponse.json({ message: 'User with this email already exists' }, { status: 400 });
		open('register');
		fill(SIGNUP);
		submit();
		expect(await screen.findByText('User with this email already exists')).toBeTruthy();
		expect(getTestUrl()).toBe('/signup');
		expect(store.getState().user.token).toBeNull();
	});
});
