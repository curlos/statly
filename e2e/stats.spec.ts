import type { Page } from '@playwright/test';
import { expect, test } from './utils/test';

// The expected numbers were added up from the backup file separately from the app's code.

const showAllTime = async (page: Page, region: string) => {
	const card = page.getByRole('region', { name: region });
	await card.getByRole('button', { name: 'Select option, currently: Day' }).click();
	await card.getByRole('option', { name: 'All' }).click();
	return card;
};

test('the overview shows the totals of everything', async ({ page, filledAccount, openAs }) => {
	await openAs(filledAccount, '/stats/overview');

	const overview = page.getByRole('region', { name: 'Overview' });
	await expect(overview).toContainText(/(?<!\d)488\s*Total Focus Records/);
	await expect(overview).toContainText(/604h43m\s*Total Focus Time/);
	await expect(overview).toContainText(/(?<!\d)212\s*Total Completion/);
	await expect(page.getByRole('main')).toContainText(/(?<!\d)6\s*Projects/);
});

test('the focus page splits all focus time by project', async ({ page, filledAccount, openAs }) => {
	await openAs(filledAccount, '/stats/focus');

	const details = await showAllTime(page, 'Details');

	const projects = details.getByRole('listitem');
	await expect(projects).toHaveCount(4);
	await expect(projects.nth(0)).toContainText(/Exercise\s*337h49m/);
	await expect(projects.nth(1)).toContainText(/Online Courses\s*160h4m/);
	await expect(projects.nth(2)).toContainText(/LEGO\s*91h37m/);
	await expect(projects.nth(3)).toContainText(/Books\s*15h12m/);
});

test('the task page splits all completed tasks by project', async ({ page, filledAccount, openAs }) => {
	await openAs(filledAccount, '/stats/task');

	const stats = await showAllTime(page, 'Completion Stats');

	await expect(stats).toContainText(/(?<!\d)212\s*Completed Tasks/);
	const projects = stats.getByRole('listitem');
	await expect(projects.filter({ hasText: 'LEGO' })).toContainText('79 tasks');
	await expect(projects.filter({ hasText: 'Books' })).toContainText('54 tasks');
	const topDay = page.getByRole('list', { name: 'Days ranked by completed tasks' }).getByRole('listitem').first();
	await expect(topDay).toContainText(/14 completed tasks.*Nov 10, 2024/);
});
