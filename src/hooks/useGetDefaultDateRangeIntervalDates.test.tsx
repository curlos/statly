import { waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { API_URL } from '../mocks/handlers';
import { server } from '../mocks/server';
import { makeUserSettings } from '../test-utils/fixtures';
import { renderHookWithApp } from '../test-utils/render';
import useGetDefaultDateRangeIntervalDates from './useGetDefaultDateRangeIntervalDates';

const getDates = async (now: Date, defaultDateRangeInterval: string, defaultCustomStartDate = '') => {
	vi.useFakeTimers({ toFake: ['Date'], now });
	server.use(
		http.get(`${API_URL}/user-settings`, () =>
			HttpResponse.json(makeUserSettings({ defaultDateRangeInterval, defaultCustomStartDate }))
		)
	);
	const { result } = renderHookWithApp(() => useGetDefaultDateRangeIntervalDates());
	await waitFor(() => expect(result.current.dateInterval).toBe(defaultDateRangeInterval));
	return [result.current.startDate, result.current.endDate];
};

describe('the dates of the default date range', () => {
	it.each([
		['Day', 'late in the evening', new Date(2026, 0, 7, 23, 30), 'Jan 7, 2026', 'Jan 7, 2026'],
		['Week', 'on a Monday', new Date(2026, 0, 5, 12), 'Jan 5, 2026', 'Jan 11, 2026'],
		['Week', 'on a Sunday', new Date(2026, 0, 11, 12), 'Jan 5, 2026', 'Jan 11, 2026'],
		['Week', 'across New Year', new Date(2026, 0, 1, 12), 'Dec 29, 2025', 'Jan 4, 2026'],
		['Week', 'when the clocks change', new Date(2026, 9, 26, 23, 30), 'Oct 26, 2026', 'Nov 1, 2026'],
		['Month', 'on its last evening', new Date(2026, 0, 31, 23, 30), 'Jan 1, 2026', 'Jan 31, 2026'],
		['Month', 'in a leap February', new Date(2028, 1, 10, 12), 'Feb 1, 2028', 'Feb 29, 2028'],
		['Month', 'in December', new Date(2025, 11, 15, 12), 'Dec 1, 2025', 'Dec 31, 2025'],
		['Year', 'on its last evening', new Date(2025, 11, 31, 23, 30), 'Jan 1, 2025', 'Dec 31, 2025'],
		['All', 'any day', new Date(2026, 0, 7, 12), '', ''],
	])('%s %s', async (interval, _when, now, start, end) => {
		expect(await getDates(now, interval)).toEqual([start, end]);
	});

	it('Custom runs from the saved start date to today', async () => {
		const saved = new Date(2025, 10, 3, 12).toISOString();
		expect(await getDates(new Date(2026, 0, 7, 12), 'Custom', saved)).toEqual(['Nov 3, 2025', 'Jan 7, 2026']);
	});

	it('Custom has no start when none was saved', async () => {
		expect((await getDates(new Date(2026, 0, 7, 12), 'Custom'))[0]).toBe('');
	});

	it('has no dates while settings load', () => {
		const { result } = renderHookWithApp(() => useGetDefaultDateRangeIntervalDates());
		expect(result.current).toEqual({ startDate: '', endDate: '', dateInterval: '' });
	});
});
