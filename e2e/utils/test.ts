import { test as base, type Page } from '@playwright/test';
import { BACKUP_FILE, createAccount, importBackup, type Account } from './account';
import { APP_URL, BACKEND_URL } from './urls';

interface Fixtures {
	// A new, empty account
	account: Account;
	// A new account filled with the test data
	filledAccount: Account;
	// A second visitor, in a separate browser window with nothing saved
	otherVisitor: Page;
	// Opens a page already logged in as an account
	openAs: (account: Account, path: string) => Promise<void>;
}

// Blocks every other site, so the tests don't need the internet and can't reach a real service.
const blockOtherSites = (page: Page) =>
	page.context().route(
		(url) => url.protocol.startsWith('http') && ![APP_URL, BACKEND_URL].includes(url.origin),
		(route) => route.abort()
	);

export const test = base.extend<Fixtures>({
	page: async ({ page }, use) => {
		await blockOtherSites(page);
		await use(page);
	},
	otherVisitor: async ({ browser }, use) => {
		const page = await browser.newPage();
		await blockOtherSites(page);
		await use(page);
		await page.close();
	},
	account: async ({ request }, use) => {
		await use(await createAccount(request));
	},
	filledAccount: async ({ request }, use) => {
		const account = await createAccount(request);
		await importBackup(request, account, BACKUP_FILE);
		await use(account);
	},
	openAs: async ({ page }, use) => {
		await use(async ({ token }, path) => {
			// A plain file on the same site, to save the login before the app loads
			await page.goto('/checklist-icon.svg');
			await page.evaluate((value) => localStorage.setItem('token', value), token);
			await page.goto(path);
		});
	},
});

export { expect } from '@playwright/test';
