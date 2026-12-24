import { mkdir } from 'fs/promises';
import sharp from 'sharp';
import { expect, test } from '../e2e/utils/test';
import { UI_THEMES } from '../src/components/SidebarModal/uiThemes';

// Saves a picture of the demo's Stats page in each UI theme. They go to test-results first, because the dev server reloads the page when a file in src changes.
const FOLDER = 'test-results/theme-previews';
test.use({ viewport: { width: 1100, height: 700 }, deviceScaleFactor: 2 });

for (const { key } of UI_THEMES) {
	test(key, async ({ page }) => {
		await page.goto('/demo');
		await expect(page).toHaveURL(/\/stats/);

		// The demo keeps its settings changes in the browser
		await page.evaluate(
			(uiTheme) => localStorage.setItem('guestSettingsPatches', JSON.stringify([{ 'theme.uiTheme': uiTheme }])),
			key
		);
		await page.goto('/stats/focus');
		await expect(page.locator('html')).toHaveAttribute('data-ui-theme', key);
		await expect(page.getByText('488', { exact: true })).toBeVisible();
		await page.evaluate(() => document.fonts.ready);
		await page.waitForTimeout(1000);

		// The top left corner of the page, below the demo's message
		const title = await page.getByRole('heading', { level: 1 }).boundingBox();
		const picture = await page.screenshot({
			animations: 'disabled',
			clip: { x: 30, y: title!.y - 25, width: 540, height: 297 },
		});
		await mkdir(FOLDER, { recursive: true });
		await sharp(picture).resize(600, 330).webp({ quality: 80 }).toFile(`${FOLDER}/${key}.webp`);
	});
}
