import { fireEvent, render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../../mocks/handlers';
import { server } from '../../../mocks/server';
import { renderWithApp } from '../../../test-utils/render';
import CalendarHeatmap from './FocusSection/CalendarHeatmap';
import FocusOverviewCard from './FocusSection/OverviewCard';
import TodaysActionReport from './OverviewSection/TodaysActionReport';
import TaskOverviewCard from './TaskSection/OverviewCard';

const setNow = (text: string) => vi.useFakeTimers({ toFake: ['Date'], now: new Date(text) });

// The dates a request asks for, like "2026-1-5 to 2026-1-11"
const getRange = (request: Request) => {
	const { searchParams } = new URL(request.url);
	return ['interval-start-date', 'interval-end-date']
		.map((name) => new Date(searchParams.get(name) as string))
		.map((date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`)
		.join(' to ');
};

describe('focus overview', () => {
	const answer = (days: Record<string, { duration: number; count: number }>) =>
		server.use(
			http.get(`${API_URL}/stats/focus`, ({ request }) => {
				const day = days[getRange(request)];
				return HttpResponse.json({
					byDay: day ? [day] : [],
					summary: { totalRecords: 1234, totalDuration: 360000 },
				});
			})
		);

	beforeEach(() => {
		setNow('2026-01-01T12:00:00');
	});

	it('compares today with yesterday when yesterday was better', async () => {
		answer({
			'2026-1-1 to 2026-1-1': { duration: 3600, count: 2 },
			'2025-12-31 to 2025-12-31': { duration: 9000, count: 5 },
		});
		renderWithApp(<FocusOverviewCard />);
		expect(await screen.findByText('3 fewer focus records than yesterday')).toBeTruthy();
		expect(await screen.findByText('1h30m less focus time than yesterday')).toBeTruthy();
		expect(await screen.findByText('1,234')).toBeTruthy();
		expect(await screen.findByText('100h')).toBeTruthy();
	});

	it('counts a day without records as zero', async () => {
		answer({ '2026-1-1 to 2026-1-1': { duration: 3600, count: 2 } });
		renderWithApp(<FocusOverviewCard />);
		expect(await screen.findByText('2 more focus records than yesterday')).toBeTruthy();
		expect(await screen.findByText('1h more focus time than yesterday')).toBeTruthy();
	});
});

describe('task overview', () => {
	const show = (counts: Record<string, number>) => {
		server.use(
			http.get(`${API_URL}/stats/tasks`, ({ request }) =>
				HttpResponse.json({ byDay: [], summary: { totalCount: counts[getRange(request)] ?? 0 } })
			)
		);
		renderWithApp(<TaskOverviewCard />);
	};

	beforeEach(() => {
		// A Tuesday, and the last day of a month longer than the one before it
		setNow('2026-03-31T12:00:00');
	});

	it.each([
		['Day', '2026-3-31 to 2026-3-31', '2026-3-30 to 2026-3-30', 'yesterday'],
		['Week', '2026-3-30 to 2026-4-5', '2026-3-23 to 2026-3-29', 'last week'],
		['Month', '2026-3-1 to 2026-3-31', '2026-2-1 to 2026-2-28', 'last month'],
		['Year', '2026-1-1 to 2026-12-31', '2025-1-1 to 2025-12-31', 'last year'],
	])('compares a %s with the one before', async (interval, current, previous, name) => {
		show({ [current]: 1010, [previous]: 1013 });
		if (interval !== 'Day') {
			fireEvent.click(screen.getByRole('button', { name: /Select option/ }));
			fireEvent.click(screen.getByRole('option', { name: interval }));
		}
		expect(await screen.findByText(`3 fewer than ${name}`)).toBeTruthy();
		expect(screen.getByText('1,010')).toBeTruthy();
	});

	it.fails('says "0 Completed Tasks" (known bug)', () => {
		show({});
		expect(screen.getByText('Completed Tasks')).toBeTruthy();
	});
});

describe("today's badges", () => {
	it.each([
		[3599, 0],
		[3600, 1],
		[10799, 2],
		[10800, 3],
		[21600, 6],
		[50000, 6],
	])('gives the badges earned by %i seconds of focus: %i', (todayFocusDuration, count) => {
		render(<TodaysActionReport todayFocusDuration={todayFocusDuration} />);
		expect(screen.queryAllByRole('img', { name: /- earned$/ })).toHaveLength(count);
		expect(screen.queryAllByRole('img', { name: /- not yet earned$/ })).toHaveLength(6 - count);
	});
});

describe('year grid', () => {
	const show = () => {
		const statsData = { byDay: [{ date: '2026-07-10', duration: 5400, count: 1 }] };
		renderWithApp(<CalendarHeatmap selectedDates={[new Date()]} statsData={statsData as never} />);
	};
	const getTabStop = () => document.querySelector('[role="group"] button[tabindex="0"]')?.getAttribute('aria-label');

	it("shows each day's time, and keyboard users start on today", () => {
		setNow('2026-07-10T12:00:00');
		show();
		expect(document.querySelectorAll('[role="group"] button')).toHaveLength(365);
		expect(screen.getByLabelText('July 11, 2026: 0m')).toBeTruthy();
		expect(getTabStop()).toBe('July 10, 2026: 1h30m');
	});

	it.fails('starts keyboard users on today just after midnight in summer (known bug)', () => {
		setNow('2026-07-10T00:30:00');
		show();
		expect(getTabStop()).toBe('July 10, 2026: 1h30m');
	});
});
