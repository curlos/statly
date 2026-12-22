import { expect, test } from './utils/test';

const RECORDS_HEADING = 'Focus Records (488) - 604h43m';

test('the demo link opens the demo account with recent data', async ({ page }) => {
	await page.goto('/demo');

	await expect(page).toHaveURL('/stats/overview');
	await expect(page.getByText("You're in demo mode.")).toBeVisible();
	// The newest day of the demo data (4 records, 6h 4m) is always moved to today
	const overview = page.getByRole('region', { name: 'Overview' });
	await expect(overview).toContainText(/(?<!\d)4\s*Today's Focus Records/);
	await expect(overview).toContainText(/6h4m\s*Today's Focus/);
	await expect(overview).toContainText(/(?<!\d)488\s*Total Focus Records/);
});

test('a setting changed in the demo stays in that browser and nobody else sees it', async ({ page, otherVisitor }) => {
	await page.goto('/demo');
	await expect(page).toHaveURL('/stats/overview');
	await page.goto('/focus-records');
	await expect(page.getByRole('heading', { name: RECORDS_HEADING })).toBeVisible();

	await page.getByRole('button', { name: 'Open page settings' }).click();
	await page.getByRole('checkbox', { name: 'Show Total Focus Time' }).click();
	const withoutTime = page.getByRole('heading', { name: 'Focus Records (488)', exact: true });
	await expect(withoutTime).toBeVisible();
	await page.reload();
	await expect(withoutTime).toBeVisible();

	await otherVisitor.goto('/demo');
	await expect(otherVisitor).toHaveURL('/stats/overview');
	await otherVisitor.goto('/focus-records');
	await expect(otherVisitor.getByRole('heading', { name: RECORDS_HEADING })).toBeVisible();
});
