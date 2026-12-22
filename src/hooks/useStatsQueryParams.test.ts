import { act, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { useApplyDefaultDateRangeContext } from '../contexts/useApplyDefaultDateRangeContext';
import { API_URL } from '../mocks/handlers';
import { server } from '../mocks/server';
import { useGetOverviewStatsQuery } from '../services/resources/statsApi';
import { makeUserSettings } from '../test-utils/fixtures';
import { renderHookWithApp } from '../test-utils/render';
import { setTestUrl } from '../test-utils/testUrl';
import { useStatsQueryParams } from './useStatsQueryParams';

const SUBTASKS = 'task-id-include-focus-records-from-subtasks';

describe('useStatsQueryParams', () => {
	it('sends only the time zone and subtasks setting when nothing is filtered', () => {
		const { result } = renderHookWithApp(() => useStatsQueryParams(), { url: '/stats' });
		const sent = Object.fromEntries(Object.entries(result.current).filter(([, value]) => value !== undefined));
		expect(sent).toEqual({ timezone: 'America/New_York', [SUBTASKS]: true });
	});

	it('sends the filters in the URL', () => {
		const url =
			'/stats?projects=p1,p2&projects-todoist=t1&categories=c1&search=tea&search-whole-word=true&focus-apps=TickTick' +
			'&to-do-list-apps=Todoist&task-id=task-1&emotions=joy&general=with-notes&year-agnostic=true';
		const { result } = renderHookWithApp(() => useStatsQueryParams(), { url });
		expect(result.current).toMatchObject({
			'projects-ticktick': 'p1,p2',
			'projects-todoist': 't1',
			categories: 'c1',
			search: 'tea',
			'search-whole-word': 'true',
			'focus-apps': 'TickTick',
			'to-do-list-apps': 'Todoist',
			'task-id': 'task-1',
			emotions: 'joy',
			general: 'with-notes',
			'year-agnostic': 'true',
		});
	});

	it("keeps a card's own dates apart from the dates in the URL", () => {
		const { result } = renderHookWithApp(
			() =>
				useStatsQueryParams({
					'group-by': 'project',
					'interval-start-date': 'January 5, 2026',
					'interval-end-date': 'January 11, 2026',
					nested: true,
				}),
			{ url: '/stats?start-date=Jan+1%2C+2026&end-date=Jan+31%2C+2026' }
		);
		expect(result.current).toMatchObject({
			'start-date': 'Jan 1, 2026',
			'end-date': 'Jan 31, 2026',
			'interval-start-date': 'January 5, 2026',
			'interval-end-date': 'January 11, 2026',
			'group-by': 'project',
			nested: true,
		});
	});

	it('follows the URL when a filter changes', () => {
		const { result } = renderHookWithApp(() => useStatsQueryParams(), { url: '/stats?projects=p1' });
		act(() => setTestUrl('/stats?projects=p2'));
		expect(result.current['projects-ticktick']).toBe('p2');
	});

	it("follows the user's subtasks setting", async () => {
		const pages = { focusRecords: { taskIdIncludeFocusRecordsFromSubtasks: false } };
		server.use(http.get(`${API_URL}/user-settings`, () => HttpResponse.json(makeUserSettings({ pages }))));
		const { result } = renderHookWithApp(() => useStatsQueryParams(), { url: '/stats' });
		await waitFor(() => expect(result.current[SUBTASKS]).toBe(false));
	});

	it.fails('waits for the default date range instead of loading everything first (known bug)', async () => {
		vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 7, 12) });
		const startDates: (string | null)[] = [];
		server.use(
			http.get(`${API_URL}/user-settings`, () =>
				HttpResponse.json(makeUserSettings({ defaultDateRangeInterval: 'Day' }))
			),
			http.get(`${API_URL}/stats/overview`, ({ request }) => {
				startDates.push(new URL(request.url).searchParams.get('start-date'));
				return HttpResponse.json({});
			})
		);
		renderHookWithApp(
			() =>
				useGetOverviewStatsQuery(useStatsQueryParams(), {
					skip: useApplyDefaultDateRangeContext().shouldSkipQuery,
				}),
			{ url: '/stats' }
		);
		await waitFor(() => expect(startDates).toContain('Jan 7, 2026'));
		expect(startDates).toEqual(['Jan 7, 2026']);
	});
});
