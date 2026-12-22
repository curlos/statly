import { act, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../mocks/handlers';
import { server } from '../mocks/server';
import { useSharedQueryParams } from '../hooks/useSharedQueryParams';
import { useUserSettingsContext } from '../pages/focus-records/useUserSettingsContext';
import { makeUserSettings } from '../test-utils/fixtures';
import { renderHookWithApp } from '../test-utils/render';
import { getTestParams, getTestUrl, setTestUrl } from '../test-utils/testUrl';
import { useApplyDefaultDateRangeContext } from './useApplyDefaultDateRangeContext';
import { useSearchParamsContext } from './useSearchParamsContext';

const THIS_WEEK = { 'start-date': 'Jan 5, 2026', 'end-date': 'Jan 11, 2026', 'date-interval': 'Week' };

const renderAt = (url: string) => {
	const renders: { skip: boolean; hasDates: boolean }[] = [];
	const { result } = renderHookWithApp(
		() => {
			const { shouldSkipQuery } = useApplyDefaultDateRangeContext();
			const { updateQueryParams } = useSearchParamsContext();
			const { urlValues } = useSharedQueryParams();
			const { isLoadingGetUserSettings } = useUserSettingsContext();
			renders.push({ skip: shouldSkipQuery, hasDates: urlValues.startDateFromUrl !== '' });
			return { shouldSkipQuery, updateQueryParams, isLoadingGetUserSettings };
		},
		{ url }
	);
	const settingsLoaded = () => waitFor(() => expect(result.current.isLoadingGetUserSettings).toBe(false));
	return { result, renders, settingsLoaded };
};

const setDefaultInterval = (defaultDateRangeInterval: string, fields = {}) =>
	server.use(
		http.get(`${API_URL}/user-settings`, () =>
			HttpResponse.json(makeUserSettings({ defaultDateRangeInterval, ...fields }))
		)
	);

describe('the default date range', () => {
	beforeEach(() => {
		// A Wednesday
		vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 7, 12) });
		setDefaultInterval('Week');
	});

	it.each(['/stats', '/focus-time-goal', '/focus-records', '/completed-tasks', '/medals', '/challenges'])(
		'is added to the URL on %s',
		async (path) => {
			renderAt(path);
			await waitFor(() => expect(getTestParams()).toEqual(THIS_WEEK));
		}
	);

	it.each(['/', '/forest', '/demo'])('is not added on %s', async (path) => {
		const { settingsLoaded } = renderAt(path);
		await settingsLoaded();
		expect(getTestUrl()).toBe(path);
	});

	it.each(['/focus-records?start-date=Feb+1%2C+2025&end-date=Feb+2%2C+2025', '/focus-records?search=a'])(
		'leaves a URL that already has filters alone: %s',
		async (url) => {
			const { result, settingsLoaded } = renderAt(url);
			await settingsLoaded();
			expect(getTestUrl()).toBe(url);
			expect(result.current.shouldSkipQuery).toBe(false);
		}
	);

	it('makes pages wait until the dates are in the URL, so nothing loads unfiltered first', async () => {
		const { result, renders } = renderAt('/focus-records');
		expect(result.current.shouldSkipQuery).toBe(true);
		await waitFor(() => expect(result.current.shouldSkipQuery).toBe(false));
		expect(renders.filter(({ skip, hasDates }) => !skip && !hasDates)).toEqual([]);
	});

	it('makes pages wait while settings load, even with dates already in the URL', async () => {
		server.use(
			http.get(`${API_URL}/user-settings`, async () => {
				await delay(50);
				return HttpResponse.json(makeUserSettings());
			})
		);
		const { result, settingsLoaded } = renderAt('/focus-records?search=a');
		expect(result.current.shouldSkipQuery).toBe(true);
		await settingsLoaded();
		expect(result.current.shouldSkipQuery).toBe(false);
	});

	it('stays off after the user clears it, and the page loads without dates', async () => {
		const { result } = renderAt('/focus-records');
		await waitFor(() => expect(getTestParams()).toEqual(THIS_WEEK));
		act(() => result.current.updateQueryParams({ 'start-date': '', 'end-date': '', 'date-interval': '' }));
		await waitFor(() => expect(result.current.shouldSkipQuery).toBe(false));
		expect(getTestUrl()).toBe('/focus-records');
	});

	it('is added again when the user goes to another part of the app', async () => {
		renderAt('/focus-records');
		await waitFor(() => expect(getTestParams()).toEqual(THIS_WEEK));
		act(() => setTestUrl('/medals'));
		await waitFor(() => expect(getTestParams()).toEqual(THIS_WEEK));
		expect(getTestUrl()).toMatch(/^\/medals\?/);
	});

	it('is not added again on a sub-page of the same part', async () => {
		const { result } = renderAt('/medals/focus');
		await waitFor(() => expect(getTestParams()).toEqual(THIS_WEEK));
		act(() => setTestUrl('/medals/tasks'));
		expect(getTestUrl()).toBe('/medals/tasks');
		expect(result.current.shouldSkipQuery).toBe(false);
	});

	it.each([
		['All', {}],
		['Custom', { defaultCustomStartDate: '' }],
	])('adds nothing and loads right away for %s without a start date', async (interval, fields) => {
		setDefaultInterval(interval, fields);
		const { result, settingsLoaded } = renderAt('/focus-records');
		await settingsLoaded();
		expect(getTestUrl()).toBe('/focus-records');
		expect(result.current.shouldSkipQuery).toBe(false);
	});
});
