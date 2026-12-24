import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import { makeRing, makeUserSettings } from '../../test-utils/fixtures';
import { renderWithApp } from '../../test-utils/render';
import DailyHoursFocusGoal from './DailyHoursFocusGoal';

interface Answers {
	rings: ReturnType<typeof makeRing>[];
	today?: Record<string, number>;
	streaks?: Record<string, number>;
	combinedStreak?: number;
}

const show = ({ rings, today = {}, streaks = {}, combinedStreak = 0 }: Answers) => {
	const streak = (days: number) => ({ days, from: null, to: null });
	server.use(
		http.get(`${API_URL}/user-settings`, () =>
			HttpResponse.json(makeUserSettings({ pages: { focusHoursGoal: { rings } } }))
		),
		http.get(`${API_URL}/streaks/today`, () =>
			HttpResponse.json({
				rings: Object.entries(today).map(([ringId, totalFocusDurationForDay]) => ({
					todayData: { ringId, totalFocusDurationForDay },
				})),
			})
		),
		http.get(`${API_URL}/streaks/history`, () =>
			HttpResponse.json({
				rings: Object.entries(streaks).map(([ringId, days]) => ({ ringId, currentStreak: streak(days) })),
			})
		),
		http.get(`${API_URL}/streaks/combined`, () =>
			HttpResponse.json({ combinedStreaks: { currentStreak: streak(combinedStreak) } })
		)
	);
	renderWithApp(<DailyHoursFocusGoal />);
};
const getText = (name: string) => screen.getByRole('button', { name }).textContent;

describe('DailyHoursFocusGoal', () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-01-05T12:00:00') });
	});

	it("shows today's time, goal, percentage and streak for one ring", async () => {
		show({ rings: [makeRing()], today: { 'ring-1': 2700 }, streaks: { 'ring-1': 1200 } });
		// 45 of 60 minutes
		await screen.findByText('75.00%');
		expect(screen.getByText('45m')).toBeTruthy();
		expect(screen.getByText('1h')).toBeTruthy();
		await waitFor(() => expect(getText('View streak details for Ring 1')).toContain('1,200/7'));
	});

	it("uses today's custom goal, and not another day's", async () => {
		const customDailyFocusGoal = { '2026-01-05': 7200, '2026-01-06': 600 };
		show({ rings: [makeRing({ customDailyFocusGoal })], today: { 'ring-1': 10800 } });
		// 3 of 2 hours
		expect(await screen.findByText('150.00%')).toBeTruthy();
		expect(screen.getByText('2h')).toBeTruthy();
	});

	it('shows zero when there is no focus time or streak', async () => {
		show({ rings: [makeRing()] });
		expect(await screen.findByText('0.00%')).toBeTruthy();
		expect(screen.getByText('0m')).toBeTruthy();
		expect(getText('View streak details for Ring 1')).toContain('0/7');
	});

	it('gives each active ring its own numbers, and shows the combined streak', async () => {
		show({
			rings: [
				makeRing({ name: 'Study' }),
				makeRing({ id: 'ring-2', name: 'Work', goalSeconds: 7200, goalDays: 30 }),
				makeRing({ id: 'ring-3', name: 'Paused', isActive: false }),
			],
			today: { 'ring-2': 5400, 'ring-1': 1800 },
			streaks: { 'ring-2': 8, 'ring-1': 3 },
			combinedStreak: 2,
		});
		await waitFor(() => expect(getText('View details for Study')).toMatch(/3\/7.*30m\/1h$/));
		await waitFor(() => expect(getText('View details for Work')).toMatch(/8\/30.*1h30m\/2h$/));
		await waitFor(() => expect(getText('View combined streak details')).toContain('2/7'));
		expect(screen.queryByRole('button', { name: 'View details for Paused' })).toBeNull();
	});
});
