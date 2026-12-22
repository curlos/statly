import { act, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_URL } from '../../../../mocks/handlers';
import { server } from '../../../../mocks/server';
import { renderHookWithApp } from '../../../../test-utils/render';
import { useGetStatsForInterval } from './useGetStatsForInterval';

type Options = Parameters<typeof useGetStatsForInterval>[0];

// Answers each grouping with its own data
const answer = (path: 'focus' | 'tasks', data: Record<string, object>) =>
	server.use(
		http.get(`${API_URL}/stats/${path}`, ({ request }) =>
			HttpResponse.json(data[new URL(request.url).searchParams.get('group-by') as string] ?? {})
		)
	);
const load = (options: Partial<Options> = {}) =>
	renderHookWithApp(() =>
		useGetStatsForInterval({
			dataType: 'duration',
			initialInterval: 'All',
			initialDates: [new Date('2026-01-05T12:00:00')],
			...options,
		})
	).result;

describe('useGetStatsForInterval', () => {
	it.each([
		['Days', { day: { byDay: [{ date: '2026-01-01', duration: 60 }] } }, 'Jan 1, 2026'],
		['Weeks', { week: { byWeek: [{ date: 'December 29, 2025', duration: 60 }] } }, 'Dec 29 - Jan 4, 2026'],
		['Months', { month: { byMonth: [{ date: 'January 2026', duration: 60 }] } }, 'January 2026'],
		['Years', { year: { byYear: [{ date: '2026', duration: 60 }] } }, '2026'],
	])('names each point when grouping by %s', async (grouping, data, name) => {
		answer('focus', data);
		const result = load();
		act(() => result.current.setSelectedGroupedInterval(grouping));
		await waitFor(() => expect(result.current.data).toMatchObject([{ name, seconds: 60 }]));
	});

	it('shows both days and the times of a record that crosses midnight', async () => {
		const byRecord = [
			// 11:30 PM to 12:30 AM, then 10 to 11 AM in New York
			{ startTime: '2026-01-06T04:30:00.000Z', endTime: '2026-01-06T05:30:00.000Z', duration: 3600 },
			{ startTime: '2026-01-06T15:00:00.000Z', endTime: '2026-01-06T16:00:00.000Z', duration: 3600 },
		];
		answer('focus', { record: { byRecord } });
		const result = load({ showRecordInterval: true });
		act(() => result.current.setSelectedGroupedInterval('Records'));
		await waitFor(() => expect(result.current.data).toHaveLength(2));
		const [first, second] = result.current.data as { name: string; fullName: string }[];
		expect([first.name, second.name]).toEqual(['Jan 5, 2026 - Jan 6, 2026', 'Jan 6, 2026']);
		expect(second.fullName.replace(/\u202f/g, ' ')).toBe('Jan 6, 2026\n10:00 AM - 11:00 AM');
	});

	it.each([
		['count', 'focus'],
		['completedTasks', 'tasks'],
	] as const)('uses the number of items for %s, and 0 when there is none', async (dataType, path) => {
		answer(path, { day: { byDay: [{ date: '2026-01-01', count: 3 }, { date: '2026-01-02' }] } });
		const result = load({ dataType });
		await waitFor(() => expect(result.current.data).toMatchObject([{ score: 3 }, { score: 0 }]));
	});

	it.each([
		['Week', ['Days']],
		['Month', ['Days', 'Weeks']],
		['Year', ['Days', 'Weeks', 'Months']],
		['All', ['Days', 'Weeks', 'Months', 'Years']],
	])('only offers groupings that fit in a %s', (initialInterval, expected) => {
		answer('focus', {});
		expect(load({ initialInterval }).current.selectedGroupedIntervalOptions).toEqual(expected);
		expect(load({ initialInterval, showRecordInterval: true }).current.selectedGroupedIntervalOptions).toEqual([
			...expected,
			'Records',
		]);
	});

	it('goes back to a grouping that fits when the interval gets smaller', async () => {
		answer('focus', {});
		const result = load({ showRecordInterval: true });
		act(() => result.current.setSelectedGroupedInterval('Years'));
		act(() => result.current.setSelectedInterval('Month'));
		await waitFor(() => expect(result.current.selectedGroupedInterval).toBe('Days'));
		act(() => result.current.setSelectedInterval('Day'));
		await waitFor(() => expect(result.current.selectedGroupedInterval).toBe('Records'));
	});
});
