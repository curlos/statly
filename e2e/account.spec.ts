import { AuthPage } from './pages/AuthPage';
import { MainMenu } from './pages/MainMenu';
import { makeLogin } from './utils/account';
import { expect, test } from './utils/test';
import { BACKEND_URL } from './utils/urls';

test('someone new can sign up and lands on an empty account', async ({ page }) => {
	const login = makeLogin();

	await new AuthPage(page).signUp(login);

	await expect(page).toHaveURL('/stats/overview');
	await expect(page.getByRole('region', { name: 'Overview' })).toContainText(/(?<!\d)0\s*Total Focus Records/);
	await new MainMenu(page).open();
	await expect(page.getByRole('button', { name: `User menu for ${login.name}` })).toContainText(login.email);
});

test('someone can log in, stay logged in after a reload, and log out', async ({ page, account }) => {
	const menu = new MainMenu(page);

	await new AuthPage(page).logIn(account);
	await expect(page).toHaveURL('/stats/overview');
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Statistics' })).toBeVisible();

	await menu.logOut();
	await expect(page).toHaveURL('/login');
	await page.goto('/focus-records');
	await expect(page).toHaveURL('/login');
});

test('the wrong password shows an error and does not log in', async ({ page, account }) => {
	const auth = new AuthPage(page);

	await auth.logIn({ email: account.email, password: 'Wrong1234!' });

	await expect(auth.error).toHaveText('Invalid email or password');
	await expect(page).toHaveURL('/login');
	expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
});

test('a visitor who is not logged in is sent to the login page', async ({ page }) => {
	await page.goto('/focus-records');

	await expect(page).toHaveURL('/login');
	await expect(page.getByRole('heading', { name: 'Log In' })).toBeVisible();
});

test('after 10 wrong passwords the right one has to wait too', async ({ page, account, request }) => {
	const auth = new AuthPage(page);
	const data = { email: account.email, password: 'Wrong1234!' };
	for (let i = 0; i < 10; i++) await request.post(`${BACKEND_URL}/users/login`, { data });

	await auth.logIn(account);

	await expect(auth.error).toHaveText('Too many tries. Please wait 15 minutes and try again.');
	await expect(page).toHaveURL('/login');
});

test('after changing the password only the new one logs in, and other browsers are logged out', async ({
	page,
	otherVisitor,
	account,
	openAs,
}) => {
	const auth = new AuthPage(page);
	const menu = new MainMenu(page);
	const newPassword = 'Changed1234!';

	await new AuthPage(otherVisitor).logIn(account);
	await expect(otherVisitor).toHaveURL('/stats/overview');
	await openAs(account, '/stats/overview');
	const secondTab = await page.context().newPage();
	await secondTab.goto('/stats/overview');
	await expect(secondTab.getByRole('heading', { name: 'Statistics' })).toBeVisible();
	await menu.openPasswordForm();
	await page.getByLabel('Current Password').fill(account.password);
	await page.getByLabel('New Password', { exact: true }).fill(newPassword);
	await page.getByLabel('Confirm New Password').fill(newPassword);
	await page.getByRole('button', { name: 'Update Password' }).click();
	await expect(page.getByText('Password updated successfully!')).toBeVisible();

	// The other browser is logged out by the next thing it loads
	await otherVisitor.getByRole('link', { name: 'Focus', exact: true }).click();
	await expect(otherVisitor).toHaveURL('/login');
	// This browser goes on, in every tab
	const loaded = secondTab.waitForResponse((response) => response.url().includes('/stats/focus') && response.ok());
	await secondTab.getByRole('link', { name: 'Focus', exact: true }).click();
	await loaded;
	await expect(secondTab).toHaveURL('/stats/focus');
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Statistics' })).toBeVisible();

	await page.evaluate(() => localStorage.clear());
	await auth.logIn(account);
	await expect(auth.error).toHaveText('Invalid email or password');
	await auth.logIn({ email: account.email, password: newPassword });
	await expect(page).toHaveURL('/stats/overview');
});

test('deleting the account needs the password, logs out, and the login stops working', async ({
	page,
	account,
	openAs,
}) => {
	const auth = new AuthPage(page);

	await openAs(account, '/stats/overview');
	await new MainMenu(page).openDeleteData();
	await page.getByRole('button', { name: /Permanently delete your account/ }).click();

	const dialog = page.getByRole('alertdialog', { name: 'Do you want to delete your account?' });
	const confirm = dialog.getByRole('button', { name: 'Confirm Delete' });
	await expect(confirm).toBeDisabled();
	await dialog.getByLabel('Password').fill('Wrong1234!');
	await confirm.click();
	await expect(page.getByRole('alert').filter({ hasText: 'Incorrect password' })).toBeVisible();
	// The app also shows its general error window on top
	await page.getByRole('button', { name: 'Close error dialog' }).click();

	await dialog.getByLabel('Password').fill(account.password);
	await confirm.click();
	await expect(page).toHaveURL('/login');

	await auth.logIn(account);
	await expect(auth.error).toHaveText('Invalid email or password');
});
