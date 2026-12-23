import { expect, test } from './utils/test';

test.describe('focus records', () => {
	test('shows the newest records first with the right totals, a page at a time', async ({
		page,
		filledAccount,
		openAs,
	}) => {
		await openAs(filledAccount, '/focus-records');

		await expect(page.getByRole('heading', { name: 'Focus Records (488) - 604h43m' })).toBeVisible();
		await expect(page.getByRole('article')).toHaveCount(25);
		const newest = page.getByRole('article').first();
		await expect(newest).toContainText('November 10, 2026');
		await expect(newest).toContainText('6:30 PM - 7:00 PM (30m)');
		await expect(newest).toContainText('Cycling');

		// 488 records at 25 a page leaves 13 for the 20th
		await page.getByRole('button', { name: 'Last page' }).click();
		await expect(page.getByRole('article')).toHaveCount(13);
		await expect(page.getByRole('article').last()).toContainText('November 7, 2024');
	});

	test('searching the notes finds only the matching record', async ({ page, filledAccount, openAs }) => {
		await openAs(filledAccount, '/focus-records');
		// The filter button is off while the records load
		await expect(page.getByRole('heading', { name: 'Focus Records (488) - 604h43m' })).toBeVisible();
		await page.getByRole('button', { name: 'Open filter and sort panel' }).click();

		await page.getByRole('searchbox', { name: 'Search' }).fill('river trail');

		await expect(page.getByRole('heading', { name: 'Focus Records (1) - 30m' })).toBeVisible();
		await expect(page.getByRole('article')).toContainText('Evening ride along the river trail');
	});

	test('project and date filters narrow the list and survive a reload', async ({ page, filledAccount, openAs }) => {
		// Opening a day from the medals page links here with these dates
		await openAs(filledAccount, '/focus-records?start-date=Nov+10%2C+2026&end-date=Nov+10%2C+2026');
		await expect(page.getByRole('heading', { name: 'Focus Records (4) - 6h4m' })).toBeVisible();

		await page.getByRole('button', { name: 'Open filter and sort panel' }).click();
		await page.getByRole('checkbox', { name: 'LEGO' }).click();

		// Two LEGO sessions that day: 119 and 145 minutes
		const heading = page.getByRole('heading', { name: 'Focus Records (2) - 4h24m' });
		await expect(heading).toBeVisible();
		await page.reload();
		await expect(heading).toBeVisible();
		await expect(page.getByRole('article')).toHaveCount(2);
	});
});

test.describe('completed tasks', () => {
	test('groups tasks by the day they were completed, newest first', async ({ page, filledAccount, openAs }) => {
		await openAs(filledAccount, '/completed-tasks');

		await expect(page.getByRole('heading', { name: 'Completed Tasks (212)' })).toBeVisible();
		await expect(page.getByRole('article')).toHaveCount(7);
		await expect(page.getByRole('article').first().getByRole('heading', { level: 2 })).toHaveText(
			'November 10, 2026 (4)'
		);
		await expect(page.getByRole('article').nth(1).getByRole('heading', { level: 2 })).toHaveText(
			'November 9, 2026 (3)'
		);
	});

	test('filtering by a project shows only its tasks', async ({ page, filledAccount, openAs }) => {
		await openAs(filledAccount, '/completed-tasks');
		await expect(page.getByRole('heading', { name: 'Completed Tasks (212)' })).toBeVisible();
		await page.getByRole('button', { name: 'Open filter and sort panel' }).click();

		await page.getByRole('checkbox', { name: 'Books' }).click();

		await expect(page.getByRole('heading', { name: 'Completed Tasks (54)' })).toBeVisible();
		const projects = page.getByRole('article').getByRole('heading', { level: 3 });
		await expect(projects.first()).toHaveText('Books');
		await expect(projects.filter({ hasNotText: 'Books' })).toHaveCount(0);
	});
});
