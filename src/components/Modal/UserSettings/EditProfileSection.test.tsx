import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from '../../../mocks/handlers';
import { server } from '../../../mocks/server';
import { renderWithApp, USER_TOKEN } from '../../../test-utils/render';
import store from '../../../store/store';
import EditProfileSection from './EditProfileSection';

const fill = (values: Record<string, string>) =>
	Object.entries(values).forEach(([label, value]) =>
		fireEvent.change(screen.getByLabelText(label), { target: { value } })
	);
const valueOf = (label: string) => (screen.getByLabelText(label) as HTMLInputElement).value;
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

let sent: unknown[];
let answer: () => Response;

beforeEach(() => {
	sent = [];
	answer = () => HttpResponse.json({});
});

describe('changing the password', () => {
	const PASSWORDS = {
		'Current Password': 'OldPass1!',
		'New Password': 'NewPass1!',
		'Confirm New Password': 'NewPass1!',
	};
	const both = (password: string) => ({ 'New Password': password, 'Confirm New Password': password });

	beforeEach(() => {
		server.use(
			http.put(`${API_URL}/users/update-password`, async ({ request }) => {
				sent.push(await request.json());
				return answer();
			})
		);
		renderWithApp(<EditProfileSection />);
		fireEvent.click(screen.getByRole('tab', { name: 'Password' }));
	});

	it.each([
		['no current password', { 'Current Password': '' }, 'Current password is required'],
		['no new password', { 'New Password': '' }, 'New password is required'],
		['no second password', { 'Confirm New Password': '' }, 'Please confirm your password'],
		['a short password', both('Pass1!x'), 'Password must be at least 8 characters long'],
		['no lowercase letter', both('PASSWORD1!'), 'Password must contain at least one lowercase letter'],
		['no uppercase letter', both('password1!'), 'Password must contain at least one uppercase letter'],
		['no number', both('Password!!'), 'Password must contain at least one number'],
		['no special character', both('Password11'), 'Password must contain at least one special character (@$!%*?&)'],
		['a different second password', { 'Confirm New Password': 'NewPass2!' }, 'Passwords do not match'],
		['the same password as now', both('OldPass1!'), 'New password must be different from current password'],
	])('explains what is wrong with %s, and sends nothing', async (_name, wrong, message) => {
		fill({ ...PASSWORDS, ...wrong });
		click('Update Password');
		expect(await screen.findByText(message)).toBeTruthy();
		expect(sent).toEqual([]);
	});

	it('sends the old and new password, keeps the new token, then empties the form', async () => {
		answer = () => HttpResponse.json({ token: 'new-token' });
		fill(PASSWORDS);
		click('Update Password');
		expect(await screen.findByText('Password updated successfully!')).toBeTruthy();
		expect(sent).toEqual([{ currentPassword: 'OldPass1!', newPassword: 'NewPass1!' }]);
		await waitFor(() => expect(Object.keys(PASSWORDS).map(valueOf)).toEqual(['', '', '']));
		expect(store.getState().user).toMatchObject({ token: 'new-token', isLoggedIn: true });
		expect(localStorage.getItem('token')).toBe('new-token');
	});

	it('keeps the old token when the answer has no new one', async () => {
		answer = () => HttpResponse.json({});
		fill(PASSWORDS);
		click('Update Password');
		expect(await screen.findByText('Password updated successfully!')).toBeTruthy();
		expect(localStorage.getItem('token')).toBe(USER_TOKEN);
	});

	it('shows the error from the server until you switch tabs', async () => {
		answer = () => HttpResponse.json({ message: 'Invalid current password' }, { status: 401 });
		fill(PASSWORDS);
		click('Update Password');
		expect(await screen.findByText('Invalid current password')).toBeTruthy();
		expect(screen.queryByText('Password updated successfully!')).toBeNull();
		expect(localStorage.getItem('token')).toBe(USER_TOKEN);

		fireEvent.click(screen.getByRole('tab', { name: 'Profile' }));
		expect(screen.queryByText('Invalid current password')).toBeNull();
	});
});

describe('changing the profile', () => {
	const PASSWORD_LABEL = 'Current Password (required for email change)';

	beforeEach(() => {
		server.use(
			http.put(`${API_URL}/users/update-profile`, async ({ request }) => {
				sent.push(Object.fromEntries(await request.formData()));
				return answer();
			})
		);
		renderWithApp(<EditProfileSection />);
	});

	it('starts with the current name and email', () => {
		expect([valueOf('Name'), valueOf('Email'), valueOf(PASSWORD_LABEL)]).toEqual([
			'John Smith',
			'john@test.com',
			'',
		]);
	});

	it.each([
		['nothing changed', {}, 'No changes to save'],
		['only spaces around the name changed', { Name: ' John Smith ' }, 'No changes to save'],
		['the name is empty', { Name: '' }, 'Name is required'],
		['the name is only spaces', { Name: '  ' }, 'Name cannot be empty'],
		['the email is empty', { Email: '' }, 'Email is required'],
		['the email is not one', { Email: 'john@test' }, 'Please enter a valid email address'],
	])('sends nothing and says so when %s', async (_name, values, message) => {
		fill(values);
		click('Update Profile');
		expect(await screen.findByText(message)).toBeTruthy();
		expect(sent).toEqual([]);
	});

	it('sends only the name when only the name changed', async () => {
		fill({ Name: 'Jane' });
		click('Update Profile');
		expect(await screen.findByText('Profile updated successfully!')).toBeTruthy();
		expect(sent).toEqual([{ name: 'Jane' }]);
	});

	it('sends the password along with a new email, then empties it', async () => {
		fill({ Email: 'new@test.com', [PASSWORD_LABEL]: 'OldPass1!' });
		click('Update Profile');
		expect(await screen.findByText('Profile updated successfully!')).toBeTruthy();
		expect(sent).toEqual([{ name: 'John Smith', email: 'new@test.com', currentPassword: 'OldPass1!' }]);
		await waitFor(() => expect(valueOf(PASSWORD_LABEL)).toBe(''));
		expect(valueOf('Email')).toBe('new@test.com');
	});

	it('shows the error from the server and keeps what was typed', async () => {
		answer = () => HttpResponse.json({ message: 'Email already in use' }, { status: 400 });
		fill({ Email: 'new@test.com', [PASSWORD_LABEL]: 'OldPass1!' });
		click('Update Profile');
		expect(await screen.findByText('Email already in use')).toBeTruthy();
		expect(valueOf('Email')).toBe('new@test.com');
	});

	const WRONG_TYPE = 'Please choose a JPG, PNG or WebP picture';
	const pickPicture = (content: BlobPart, type: string) =>
		fireEvent.change(document.querySelector('input[type=file]') as Element, {
			target: { files: [new File([content], 'me', { type })] },
		});

	it.each(['text/plain', 'image/gif', 'image/svg+xml', ''])('refuses a file of type "%s"', async (type) => {
		pickPicture('x', type);
		expect(await screen.findByText(WRONG_TYPE)).toBeTruthy();
		expect(screen.queryByText('Crop Image')).toBeNull();
	});

	it('refuses a file that only claims to be a picture', async () => {
		pickPicture('not a picture', 'image/png');
		// jsdom doesn't load images, so this says what a browser would
		fireEvent.error(await screen.findByAltText('Crop preview'));
		expect(await screen.findByText(WRONG_TYPE)).toBeTruthy();
		await waitFor(() => expect(screen.queryByText('Crop Image')).toBeNull());
	});

	it('clears an earlier error once a good picture is picked', async () => {
		pickPicture('x', 'text/plain');
		expect(await screen.findByText(WRONG_TYPE)).toBeTruthy();
		pickPicture('x', 'image/webp');
		expect(await screen.findByText('Crop Image')).toBeTruthy();
		expect(screen.queryByText(WRONG_TYPE)).toBeNull();
	});

	it('refuses a picture over 5 MB', async () => {
		pickPicture(new Uint8Array(5 * 1024 * 1024 + 1), 'image/png');
		expect(await screen.findByText('Image size must be less than 5MB')).toBeTruthy();
	});
});
