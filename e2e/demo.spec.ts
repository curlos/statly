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

test('the Stats page scrolls as one page under the demo banner', async ({ page }) => {
	await page.goto('/demo');
	await expect(page).toHaveURL('/stats/overview');
	await page.goto('/stats/focus');
	await expect(page.getByRole('region', { name: 'Overview' })).toContainText(/488\s*Total Focus Records/);

	// Scrolling with the mouse over the page moves the page itself, not a box inside it
	await page.mouse.move(400, 400);
	await page.mouse.wheel(0, 600);
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
	await expect(page.getByText("You're in demo mode.")).not.toBeInViewport();
});

for (const { name, viewport } of [
	{ name: 'computer', viewport: { width: 1500, height: 1330 } },
	{ name: 'phone', viewport: { width: 390, height: 800 } },
]) {
	test(`the demo banner does not make a page that fits the window scroll on a ${name}`, async ({ page }) => {
		await page.setViewportSize(viewport);
		await page.goto('/demo');
		await expect(page).toHaveURL('/stats/overview');
		for (const path of ['/focus-time-goal', '/medals', '/challenges']) {
			await page.goto(path);
			await expect(page.getByText("You're in demo mode.")).toBeVisible();
			await expect(page.locator('#main-content')).toBeVisible();
			await page.waitForLoadState('networkidle');
			// How much taller the page is than the window
			await expect
				.poll(() => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight), path)
				.toBeLessThanOrEqual(0);
		}

		// Leaving the demo gives the banner's room back
		await page.getByRole('button', { name: 'Sign up to connect your own TickTick' }).click();
		await expect(page).toHaveURL('/signup');
		await expect
			.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--demo-banner-height')))
			.toBe('');
	});
}
