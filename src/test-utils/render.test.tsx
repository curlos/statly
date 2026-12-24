import { act, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { useSearchParamsContext } from '../contexts/useSearchParamsContext';
import { API_URL } from '../mocks/handlers';
import { server } from '../mocks/server';
import { useUserSettingsContext } from '../pages/focus-records/useUserSettingsContext';
import { makeUserSettings } from './fixtures';
import { renderHookWithApp } from './render';
import { getTestUrl } from './testUrl';

// Checks the test setup itself: the real providers, fake API answers and the pretend URL work together.
describe('the test setup', () => {
	it('loads settings from the fake API, and a test can change the answer', async () => {
		server.use(
			http.get(`${API_URL}/user-settings`, () =>
				HttpResponse.json(makeUserSettings({ defaultDateRangeInterval: 'Week' }))
			)
		);
		const { result } = renderHookWithApp(() => useUserSettingsContext());
		await waitFor(() => expect(result.current.defaultDateRangeInterval).toBe('Week'));
	});

	it('starts each test with nothing loaded from the last one', async () => {
		const { result } = renderHookWithApp(() => useUserSettingsContext());
		await waitFor(() => expect(result.current.isLoadingGetUserSettings).toBe(false));
		expect(result.current.defaultDateRangeInterval).toBe('All');
	});

	it('follows the app when it changes the URL', async () => {
		const { result } = renderHookWithApp(() => useSearchParamsContext(), { url: '/focus-records?search=a' });
		act(() => result.current.updateQueryParams({ search: 'b' }));
		expect(getTestUrl()).toBe('/focus-records?search=b');
		await waitFor(() => expect(result.current.searchParams.get('search')).toBe('b'));
	});

	it('uses the New York time zone', () => {
		expect(new Date('2026-01-05T03:00:00Z').getDate()).toBe(4);
	});
});
