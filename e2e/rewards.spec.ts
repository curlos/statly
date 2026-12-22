import { expect, test } from './utils/test';

test('medals count the days each goal was reached and link to them', async ({ page, filledAccount, openAs }) => {
	await openAs(filledAccount, '/medals/focus/daily');

	await expect(page.getByRole('radio', { name: 'Focus 1h daily, earned 192 times' })).toBeAttached();
	await expect(page.getByRole('radio', { name: 'Focus 8h daily, earned 9 times' })).toBeAttached();
	await expect(page.getByRole('radio', { name: 'Focus 10h daily, earned 4 times' })).toBeChecked();

	await page.getByRole('link', { name: 'View focus records for December 3, 2025' }).click();
	// 41,540 seconds that day
	await expect(page.getByRole('heading', { name: /^Focus Records \(\d+\) - 11h32m$/ })).toBeVisible();
});

test('challenges show the day each total was reached', async ({ page, filledAccount, openAs }) => {
	await openAs(filledAccount, '/challenges/focus');

	for (const name of [
		'Focus 1 Hour, completed on November 7, 2024',
		'Focus 10 Hours, completed on December 18, 2024',
		'Focus 100 Hours, completed on December 23, 2025',
		'Focus 600 Hours, completed on November 10, 2026',
	]) {
		await expect(page.getByRole('radio', { name })).toBeAttached();
	}
	await expect(page.getByRole('radio', { name: /^Focus 700 Hours, completed/ })).toHaveCount(0);
});
