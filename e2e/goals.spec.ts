import { importBackup } from './utils/account';
import { expect, test } from './utils/test';

const DAY_MS = 24 * 60 * 60 * 1000;

// A focus record that starts around noon in New York, a number of days ago.
const recordDaysAgo = (days: number, minutes: number) => {
	const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
	const start = new Date(new Date(`${today}T17:00:00Z`).getTime() - days * DAY_MS);
	const times = {
		startTime: start.toISOString(),
		endTime: new Date(start.getTime() + minutes * 60_000).toISOString(),
		duration: minutes * 60,
	};
	return {
		id: `goal-record-${days}`,
		source: 'FocusRecordTickTick',
		...times,
		pauseDuration: 0,
		note: '',
		crossesMidnight: false,
		emotions: [],
		tasks: [{ taskId: 'task-1', title: 'Reading', projectId: 'p1', projectName: 'Books', ...times }],
	};
};

// An hour on each of the last two days, and half an hour so far today. The goal is an hour a day.
const backup = { response: [recordDaysAgo(2, 60), recordDaysAgo(1, 60), recordDaysAgo(0, 30)] };

test("the ring shows today's progress and the streak so far", async ({ page, request, account, openAs }) => {
	await importBackup(request, account, backup);
	await openAs(account, '/focus-time-goal');

	await expect(page.getByRole('main')).toContainText(/30m\/1h\s*50\.00%/);
	// Today isn't done yet, but that doesn't break the streak
	const streak = page.getByRole('button', { name: 'View streak details for Ring 1' });
	await expect(streak).toHaveText(/2\/7$/);

	await streak.click();
	await expect(page.getByRole('group', { name: 'Longest Streak' })).toContainText('2 Days');
});

test('lowering the goal updates the ring and the streak, and is saved', async ({ page, request, account, openAs }) => {
	await importBackup(request, account, backup);
	await openAs(account, '/focus-time-goal');
	await expect(page.getByRole('main')).toContainText(/30m\/1h/);

	await page.getByRole('button', { name: 'Open page settings' }).click();
	await page.getByRole('spinbutton', { name: 'Hours' }).fill('0');
	await page.getByRole('spinbutton', { name: 'Minutes' }).fill('30');

	const streak = page.getByRole('button', { name: 'View streak details for Ring 1' });
	await expect(page.locator('#main-content')).toContainText(/30m\/30m\s*100\.00%/);
	await expect(streak).toHaveText(/3\/7$/);
	await page.reload();
	await expect(page.getByRole('main')).toContainText(/30m\/30m\s*100\.00%/);
	await expect(streak).toHaveText(/3\/7$/);
});
