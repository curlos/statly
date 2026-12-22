import { act, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import { makeFocusRecord, makeUserSettings } from '../../test-utils/fixtures';
import { renderHookWithApp } from '../../test-utils/render';
import { setTestUrl } from '../../test-utils/testUrl';
import { useFocusRecordsQuery } from './useFocusRecordsQuery';

let requests: Record<string, string>[];

beforeEach(() => {
	requests = [];
	server.use(
		http.get(`${API_URL}/focus-records`, ({ request }) => {
			requests.push(Object.fromEntries(new URL(request.url).searchParams));
			return HttpResponse.json({
				data: [makeFocusRecord({ id: 'r1' })],
				total: 60,
				totalPages: 3,
				totalDuration: 3600,
				onlyTasksTotalDuration: 1800,
				emotionCounts: { joy: 2 },
				noteStats: { totalCharacters: 5, totalWords: 1 },
				ancestorTasksById: {},
			});
		})
	);
});

const loadAt = async (url: string) => {
	const { result } = renderHookWithApp(() => useFocusRecordsQuery(), { url });
	await waitFor(() => expect(result.current.focusRecords).toBeDefined());
	return result;
};

describe('useFocusRecordsQuery', () => {
	it('asks for the first page, newest first, and sends no empty filters', async () => {
		await loadAt('/focus-records');
		expect(requests).toEqual([
			{
				timezone: 'America/New_York',
				'sort-by': 'Newest',
				page: '0',
				limit: '25',
				'task-id-include-focus-records-from-subtasks': 'true',
				'show-emotion-count': 'false',
				'show-note-stats': 'false',
			},
		]);
	});

	it.each([
		['projects=p1,p2', { 'projects-ticktick': 'p1,p2' }],
		['projects-todoist=t1', { 'projects-todoist': 't1' }],
		['categories=c1,c2', { categories: 'c1,c2' }],
		['task-id=task-1', { 'task-id': 'task-1' }],
		['focus-apps=TickTick,session-app', { 'focus-apps': 'TickTick,session-app' }],
		['to-do-list-apps=Todoist', { 'to-do-list-apps': 'Todoist' }],
		['emotions=joy,fear', { emotions: 'joy,fear' }],
		['general=with-notes', { general: 'with-notes' }],
		['sort-by=Oldest', { 'sort-by': 'Oldest' }],
		['page=3', { page: '2' }],
		['search=R%26D+tea', { search: 'R&D tea' }],
		[
			'search=a&search-case-sensitive=true&search-whole-word=true&search-match-all=true&search-regex=true',
			{
				'search-case-sensitive': 'true',
				'search-whole-word': 'true',
				'search-match-all': 'true',
				'search-regex': 'true',
			},
		],
		[
			'start-date=Jan+5%2C+2026&end-date=Jan+11%2C+2026&year-agnostic=true',
			{ 'start-date': 'Jan 5, 2026', 'end-date': 'Jan 11, 2026', 'year-agnostic': 'true' },
		],
		[
			'interval-start-date=Jan+5%2C+2026&interval-end-date=Jan+6%2C+2026',
			{ 'interval-start-date': 'Jan 5, 2026', 'interval-end-date': 'Jan 6, 2026' },
		],
	])('turns ?%s into the right request', async (query, expected) => {
		await loadAt(`/focus-records?${query}`);
		expect(requests).toHaveLength(1);
		expect(requests[0]).toMatchObject(expected);
	});

	it("follows the user's settings for the page", async () => {
		const focusRecords = {
			maxFocusRecordsPerPage: 10,
			taskIdIncludeFocusRecordsFromSubtasks: false,
			showEmotionCount: true,
			showNoteStats: true,
		};
		server.use(
			http.get(`${API_URL}/user-settings`, () => HttpResponse.json(makeUserSettings({ pages: { focusRecords } })))
		);
		await loadAt('/focus-records');
		expect(requests).toHaveLength(1);
		expect(requests[0]).toMatchObject({
			limit: '10',
			'task-id-include-focus-records-from-subtasks': 'false',
			'show-emotion-count': 'true',
			'show-note-stats': 'true',
		});
	});

	it('waits for the default date range instead of loading everything first', async () => {
		vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 7, 12) });
		server.use(
			http.get(`${API_URL}/user-settings`, () =>
				HttpResponse.json(makeUserSettings({ defaultDateRangeInterval: 'Day' }))
			)
		);
		await loadAt('/focus-records');
		expect(requests.map((request) => request['start-date'])).toEqual(['Jan 7, 2026']);
	});

	it('gives the page the records, totals and filters', async () => {
		const result = await loadAt('/focus-records?page=2');
		expect(result.current).toMatchObject({
			total: 60,
			totalPages: 3,
			totalDuration: 3600,
			onlyTasksTotalDuration: 1800,
			emotionCounts: { joy: 2 },
			currentPageFromUrl: '2',
		});
		expect(result.current.focusRecords?.map(({ id }) => id)).toEqual(['r1']);
	});

	it('loads again when a filter changes', async () => {
		await loadAt('/focus-records?emotions=joy');
		act(() => setTestUrl('/focus-records?emotions=fear'));
		await waitFor(() => expect(requests.at(-1)?.emotions).toBe('fear'));
	});
});
