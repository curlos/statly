import { expect, test } from './utils/test';

test('a changed page setting is saved to the account', async ({ page, otherVisitor, filledAccount, openAs }) => {
	await openAs(filledAccount, '/focus-records');
	await expect(page.getByRole('article')).toHaveCount(25);

	await page.getByRole('button', { name: 'Open page settings' }).click();
	await page.getByRole('spinbutton', { name: 'Max Focus Records Per Page' }).fill('10');
	await expect(page.getByRole('article')).toHaveCount(10);
	await page.reload();
	await expect(page.getByRole('article')).toHaveCount(10);

	// The same account in another browser
	await otherVisitor.goto('/checklist-icon.svg');
	await otherVisitor.evaluate((token) => localStorage.setItem('token', token), filledAccount.token);
	await otherVisitor.goto('/focus-records');
	await expect(otherVisitor.getByRole('article')).toHaveCount(10);
});
