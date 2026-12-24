import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import { usersApi } from '../../services/resources/usersApi';
import { logIn } from '../../test-utils/render';
import store from '../store';

const errorModal = () => store.getState().modals.modals.ModalErrorMessenger;
const getUser = () => store.dispatch(usersApi.endpoints.getLoggedInUser.initiate());

describe('the error message for failed requests', () => {
	beforeEach(() => {
		vi.spyOn(console, 'log').mockImplementation(() => undefined);
		logIn();
	});

	it('opens with what the server said and which request it was', async () => {
		server.use(
			http.get(`${API_URL}/users/logged-in-user`, () => HttpResponse.json({ message: 'Broken' }, { status: 500 }))
		);
		await getUser();
		expect(errorModal().isOpen).toBe(true);
		expect(errorModal().props.error).toMatchObject({
			status: 500,
			message: 'Broken',
			endpoint: 'getLoggedInUser',
		});
	});

	it('has a message when the server sent none', async () => {
		server.use(http.get(`${API_URL}/users/logged-in-user`, () => new HttpResponse(null, { status: 500 })));
		await getUser();
		expect(errorModal().props.error).toMatchObject({ status: 500, message: 'An error occurred' });
	});

	it('opens when the server cannot be reached', async () => {
		server.use(http.get(`${API_URL}/users/logged-in-user`, () => HttpResponse.error()));
		await getUser();
		expect(errorModal().isOpen).toBe(true);
		expect(errorModal().props.error).toMatchObject({ status: 'FETCH_ERROR' });
	});

	it('stays closed when the request works', async () => {
		await getUser();
		expect(errorModal().isOpen).toBe(false);
	});
});
