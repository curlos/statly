import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import store from '../../store/store';
import { makeRing, makeUser, makeUserSettings } from '../../test-utils/fixtures';
import { GUEST_TOKEN, logIn, makeToken, USER_TOKEN } from '../../test-utils/render';
import { GUEST_DISABLED_MESSAGE, GUEST_RINGS_HEADER } from '../../utils/guest.utils';
import { baseAPI } from '../api';
import { deleteApi } from '../resources/deleteApi';
import { statsApi } from '../resources/statsApi';
import { streaksApi } from '../resources/streaksApi';
import { userSettingsApi } from '../resources/userSettingsApi';
import { usersApi } from '../resources/usersApi';

const { dispatch } = store;
let requests: Request[];

// Answers everything the test didn't set up itself, and keeps every request
beforeEach(() => {
	requests = [];
	server.use(
		http.all(`${API_URL}/*`, ({ request }) => {
			requests.push(request.clone());
			const isSettings = new URL(request.url).pathname === '/user-settings';
			return HttpResponse.json(isSettings ? makeUserSettings() : { token: USER_TOKEN, user: makeUser() });
		})
	);
});

const sent = () => requests.map(({ method, url }) => `${method} ${new URL(url).pathname}`);
const getUser = () => dispatch(usersApi.endpoints.getLoggedInUser.initiate(undefined, { forceRefetch: true }));
const loadSettings = async () => {
	const { data } = await dispatch(
		userSettingsApi.endpoints.getUserSettings.initiate(undefined, { forceRefetch: true })
	);
	return data?.userSettings;
};
const editSettings = (payload: object) => dispatch(userSettingsApi.endpoints.editUserSettings.initiate(payload));

describe('who can send requests', () => {
	it('sends the token with a request', async () => {
		logIn();
		await getUser();
		expect(sent()).toEqual(['GET /users/logged-in-user']);
		expect(requests[0].headers.get('authorization')).toBe(`Bearer ${USER_TOKEN}`);
	});

	it('never sends a protected request while logged out', async () => {
		const result = await getUser();
		expect(sent()).toEqual([]);
		expect(result.error).toMatchObject({ data: { message: 'User is not logged in. Request skipped.' } });
		expect(store.getState().modals.modals.ModalErrorMessenger.isOpen).toBe(false);
	});

	const credentials = { email: 'john@test.com', password: 'Password1!' };
	it.each([
		['login', () => dispatch(usersApi.endpoints.loginUser.initiate(credentials)), '/users/login'],
		['signup', () => dispatch(usersApi.endpoints.registerUser.initiate(credentials)), '/users/register'],
		['guest login', () => dispatch(usersApi.endpoints.loginAsGuest.initiate()), '/users/guest'],
	])('sends %s without a token while logged out', async (_name, send, path) => {
		await send();
		expect(sent()).toEqual([`POST ${path}`]);
		expect(requests[0].headers.has('authorization')).toBe(false);
	});
});

describe('guests', () => {
	beforeEach(() => {
		logIn(GUEST_TOKEN);
	});

	it.each([
		['deleting a record', () => dispatch(deleteApi.endpoints.deleteFocusRecord.initiate('record-1'))],
		['deleting everything', () => dispatch(deleteApi.endpoints.deleteAllDocuments.initiate(undefined))],
		[
			'changing the password',
			() => dispatch(usersApi.endpoints.updateUserPassword.initiate({ currentPassword: 'a', newPassword: 'b' })),
		],
		['saving a TickTick cookie', () => editSettings({ tickTickCookie: 'cookie' })],
	])('blocks %s and says why', async (_name, send) => {
		const result = await send();
		expect(sent()).toEqual([]);
		expect(result.error).toBeTruthy();
		expect(store.getState().toast).toEqual({ isVisible: true, message: GUEST_DISABLED_MESSAGE });
		expect(store.getState().modals.modals.ModalErrorMessenger.isOpen).toBe(false);
	});

	it('keeps settings changes in the browser and applies them on the next load', async () => {
		await loadSettings();
		await editSettings({ defaultDateRangeInterval: 'Week', 'pages.completedTasks.maxDaysPerPage': 3 });
		expect(sent()).toEqual(['GET /user-settings']);

		// Like a page reload: nothing is loaded, but the browser's storage is still there
		dispatch(baseAPI.util.resetApiState());
		const settings = await loadSettings();
		expect(settings?.defaultDateRangeInterval).toBe('Week');
		expect(settings?.pages?.completedTasks?.maxDaysPerPage).toBe(3);
		expect(settings?.pages?.focusRecords?.maxFocusRecordsPerPage).toBe(25);
	});

	it("doesn't put a guest's leftover changes on a normal account", async () => {
		await editSettings({ defaultDateRangeInterval: 'Week' });
		logIn();
		expect((await loadSettings())?.defaultDateRangeInterval).toBe('All');
	});

	it("sends a guest's changed rings with streaks requests only", async () => {
		const rings = [makeRing({ name: 'Más café', goalSeconds: 60 })];
		await editSettings({ pages: { focusHoursGoal: { rings } } });
		await dispatch(streaksApi.endpoints.getStreaksToday.initiate({ timezone: 'UTC' }));
		await dispatch(statsApi.endpoints.getOverviewStats.initiate({}));

		expect(sent()).toEqual(['GET /streaks/today', 'GET /stats/overview']);
		const [streaks, stats] = requests.map(({ headers }) => headers.get(GUEST_RINGS_HEADER));
		expect(JSON.parse(decodeURIComponent(streaks as string))).toEqual(rings);
		expect(stats).toBeNull();
	});
});

describe('logging out when the server no longer knows the user', () => {
	const answerWith = (status: number, message: string) =>
		server.use(http.get(`${API_URL}/users/logged-in-user`, () => HttpResponse.json({ message }, { status })));

	beforeEach(() => {
		logIn();
		localStorage.setItem('other', '1');
		sessionStorage.setItem('other', '1');
	});

	it.each([
		[401, 'Invalid token', 'Your session has expired. Please log in again.'],
		[404, 'User not found', 'Your account was not found. Please log in again.'],
	])('logs out and clears the browser on %i "%s"', async (status, message, shown) => {
		// jsdom can't open the login page, and logs that
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		answerWith(status, message);
		const result = await getUser();

		expect(store.getState().user).toEqual({ user: null, token: null, isLoggedIn: false });
		expect(localStorage.length).toBe(0);
		expect(sessionStorage.length).toBe(0);
		expect(result.error).toMatchObject({ data: { message: shown } });
		expect(store.getState().modals.modals.ModalErrorMessenger.isOpen).toBe(false);
	});

	describe('with another token saved in the browser', () => {
		const NEW_TOKEN = makeToken({ userId: 'user-1', tokenVersion: 1 });
		let used: (string | null)[];

		// Only knows the new token, like after a password change
		beforeEach(() => {
			used = [];
			server.use(
				http.get(`${API_URL}/users/logged-in-user`, ({ request }) => {
					used.push(request.headers.get('authorization'));
					return used.at(-1) === `Bearer ${NEW_TOKEN}`
						? HttpResponse.json(makeUser())
						: HttpResponse.json({ message: 'Invalid token' }, { status: 401 });
				})
			);
		});

		it('goes on with the token from a tab where the password was changed', async () => {
			localStorage.setItem('token', NEW_TOKEN);
			const result = await getUser();

			expect(result.data).toEqual(makeUser());
			expect(used).toEqual([`Bearer ${USER_TOKEN}`, `Bearer ${NEW_TOKEN}`]);
			expect(store.getState().user.token).toBe(NEW_TOKEN);
			expect(localStorage.getItem('other')).toBe('1');
		});

		it.each([
			['is of another user', makeToken({ userId: 'user-2' })],
			['is of a guest', GUEST_TOKEN],
			["can't be read", 'broken'],
		])('logs out without trying one that %s', async (_name, saved) => {
			vi.spyOn(console, 'error').mockImplementation(() => undefined);
			localStorage.setItem('token', saved);
			await getUser();

			expect(used).toHaveLength(1);
			expect(store.getState().user.token).toBeNull();
			expect(localStorage.getItem('token')).toBe(saved);
		});

		it('logs out when the saved one is refused too', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => undefined);
			localStorage.setItem('token', makeToken({ userId: 'user-1', tokenVersion: 9 }));
			await getUser();

			expect(used).toHaveLength(2);
			expect(store.getState().user.token).toBeNull();
			expect(localStorage.length).toBe(0);
		});
	});

	it.each([
		[401, 'Invalid current password'],
		[404, 'User Settings not found'],
		[403, 'Invalid token'],
		[500, 'User not found'],
	])('stays logged in on %i "%s"', async (status, message) => {
		answerWith(status, message);
		const result = await getUser();

		expect(result.error).toMatchObject({ status, data: { message } });
		expect(store.getState().user.token).toBe(USER_TOKEN);
		expect(localStorage.getItem('token')).toBe(USER_TOKEN);
		expect(localStorage.getItem('other')).toBe('1');
		expect(sessionStorage.getItem('other')).toBe('1');
	});
});
