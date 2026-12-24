import fs from 'fs';
import JSZip from 'jszip';
import { MainMenu } from './pages/MainMenu';
import { BACKUP_FILE, createAccount } from './utils/account';
import { expect, test } from './utils/test';

const RECORDS_HEADING = 'Focus Records (488) - 604h43m';

test('importing a backup file fills an empty account', async ({ page, account, openAs }) => {
	await openAs(account, '/focus-records');
	await expect(page.getByText('No Focus Records')).toBeVisible();

	await new MainMenu(page).importFiles([BACKUP_FILE]);

	// 488 focus records + 414 tasks + 6 projects; the settings are changed, not created
	await expect(page.getByText(/908 created/)).toBeVisible();
	await page.goto('/focus-records');
	await expect(page.getByRole('heading', { name: RECORDS_HEADING })).toBeVisible();
	await page.goto('/completed-tasks');
	await expect(page.getByRole('heading', { name: 'Completed Tasks (212)' })).toBeVisible();
});

test('a downloaded backup can be restored in another account', async ({
	page,
	request,
	filledAccount,
	openAs,
}, testInfo) => {
	await openAs(filledAccount, '/stats/overview');
	await new MainMenu(page).openManageData();
	const downloading = page.waitForEvent('download');
	await page.getByRole('button', { name: /^Backup All Data/ }).click();
	const zip = await JSZip.loadAsync(fs.readFileSync(await (await downloading).path()));

	const files = await Promise.all(
		Object.values(zip.files)
			.filter(({ dir }) => !dir)
			.map(async (file) => {
				const path = testInfo.outputPath(file.name.replace('/', '-'));
				fs.writeFileSync(path, await file.async('nodebuffer'));
				return path;
			})
	);

	await openAs(await createAccount(request), '/stats/overview');
	await new MainMenu(page).importFiles(files);
	await expect(page.getByText('Batches 1/1 Uploaded')).toBeVisible();

	await page.goto('/stats/overview');
	const overview = page.getByRole('region', { name: 'Overview' });
	await expect(overview).toContainText(/(?<!\d)488\s*Total Focus Records/);
	await expect(overview).toContainText(/604h43m\s*Total Focus Time/);
	await expect(overview).toContainText(/(?<!\d)212\s*Total Completion/);
});

test('deleting a focus record removes it and its time for good', async ({ page, filledAccount, openAs }) => {
	await openAs(filledAccount, '/focus-records');
	const newest = page.getByRole('article').first();
	await expect(newest).toContainText('Evening ride along the river trail');

	await newest.getByRole('button', { name: 'Open record options' }).click();
	await page.getByRole('menuitem', { name: 'Delete Record' }).click();
	await page.getByRole('button', { name: 'Confirm Delete' }).click();

	// It was 30 minutes long
	const heading = page.getByRole('heading', { name: 'Focus Records (487) - 604h13m' });
	await expect(heading).toBeVisible();
	await page.reload();
	await expect(heading).toBeVisible();
	await expect(page.getByText('Evening ride along the river trail')).toHaveCount(0);
});
