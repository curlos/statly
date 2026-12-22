import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../../mocks/handlers';
import { server } from '../../../mocks/server';
import store from '../../../store/store';
import { renderWithApp, USER_TOKEN } from '../../../test-utils/render';
import DeleteDataSection from './DeleteDataSection';

let counts: Record<string, number>;
let sent: { request: string; body: string }[];
let answer: () => Response;

beforeEach(() => {
	counts = { focusRecords: 1500, tasks: 20, projects: 3, projectGroups: 2 };
	sent = [];
	answer = () => HttpResponse.json({});
	server.use(
		http.get(`${API_URL}/user-settings/document-counts`, () => HttpResponse.json(counts)),
		http.delete(`${API_URL}/*`, async ({ request }) => {
			sent.push({ request: new URL(request.url).pathname, body: await request.text() });
			return answer();
		})
	);
});

const open = async () => {
	renderWithApp(<DeleteDataSection />);
	await screen.findByText('1,500 documents');
};
const choose = (label: string) => {
	fireEvent.click(screen.getByText(label));
	return screen.getByRole('alertdialog');
};
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const confirm = () => fireEvent.click(button('Confirm Delete'));
const waitUntilClosed = () => waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

describe('deleting data', () => {
	it.each([
		['Delete All Focus Records', 'Deleting 1,500 documents', '/delete/focus-records'],
		['Delete All Tasks', 'Deleting 20 documents', '/delete/tasks'],
		['Delete All Projects', 'Deleting 3 documents', '/delete/projects'],
		['Delete All Project Groups', 'Deleting 2 documents', '/delete/project-groups'],
		['Delete All Documents', '- 1,500 focus records', '/delete/all'],
	])('%s asks first, then deletes only that', async (label, shown, path) => {
		await open();
		const dialog = choose(label);
		expect(within(dialog).getByRole('heading').textContent).toBe(`${label}?`);
		expect(within(dialog).getByText(shown)).toBeTruthy();
		expect(sent).toEqual([]);

		confirm();
		await waitUntilClosed();
		expect(sent).toEqual([{ request: path, body: '' }]);
	});

	it('deletes nothing when cancelled', async () => {
		await open();
		choose('Delete All Documents');
		fireEvent.click(button('Cancel'));
		await waitUntilClosed();
		expect(sent).toEqual([]);
	});

	it('shows the new counts afterwards', async () => {
		await open();
		choose('Delete All Focus Records');
		counts.focusRecords = 0;
		confirm();
		expect(await screen.findByText('0 documents')).toBeTruthy();
	});

	it('stays open and shows the error when deleting fails', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		answer = () => HttpResponse.json({ message: 'Could not delete' }, { status: 500 });
		await open();
		choose('Delete All Tasks');
		confirm();
		await waitFor(() =>
			expect(store.getState().modals.modals.ModalErrorMessenger).toMatchObject({
				isOpen: true,
				props: { error: { message: 'Could not delete' } },
			})
		);
		expect(button('Confirm Delete').disabled).toBe(false);
	});

	it.fails('never says "undefined" when the counts failed to load (known bug)', async () => {
		server.use(
			http.get(`${API_URL}/user-settings/document-counts`, () =>
				HttpResponse.json({ message: 'No' }, { status: 500 })
			)
		);
		renderWithApp(<DeleteDataSection />);
		expect(choose('Delete All Tasks').textContent).not.toContain('undefined');
	});
});

describe('deleting the account', () => {
	const typePassword = (value: string) => fireEvent.change(screen.getByLabelText('Password'), { target: { value } });

	it('needs the password, then logs out', async () => {
		// jsdom can't open the login page, and logs that
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		await open();
		choose('Delete Account');
		expect(button('Confirm Delete').disabled).toBe(true);
		typePassword('Password1!');
		confirm();
		await waitFor(() => expect(store.getState().user.token).toBeNull());
		expect(sent).toEqual([{ request: '/users/delete-account', body: '{"password":"Password1!"}' }]);
		expect(localStorage.getItem('token')).toBeNull();
	});

	it('shows a wrong password until it is changed, and stays logged in', async () => {
		answer = () => HttpResponse.json({ message: 'Incorrect password' }, { status: 401 });
		await open();
		choose('Delete Account');
		typePassword('wrong');
		confirm();
		expect(await screen.findByText('Incorrect password')).toBeTruthy();
		expect(store.getState().user.token).toBe(USER_TOKEN);

		typePassword('wrong2');
		expect(screen.queryByText('Incorrect password')).toBeNull();
	});

	it('forgets the typed password when cancelled', async () => {
		await open();
		choose('Delete Account');
		typePassword('Password1!');
		fireEvent.click(button('Cancel'));
		await waitUntilClosed();
		choose('Delete Account');
		expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('');
	});
});
