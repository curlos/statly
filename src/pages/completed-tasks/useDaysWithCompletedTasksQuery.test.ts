import { waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import { makeTask, makeUserSettings } from '../../test-utils/fixtures';
import { renderHookWithApp } from '../../test-utils/render';
import { useDaysWithCompletedTasksQuery } from './useDaysWithCompletedTasksQuery';

let requests: Record<string, string>[];

beforeEach(() => {
	requests = [];
	server.use(
		http.get(`${API_URL}/tasks/days-with-completed-tasks`, ({ request }) => {
			requests.push(Object.fromEntries(new URL(request.url).searchParams));
			return HttpResponse.json({
				data: [{ dateStr: 'January 05, 2026', completedTasksForDay: [makeTask()] }],
				totalPages: 4,
				ancestorTasksById: {},
			});
		})
	);
});

const loadAt = async (url: string) => {
	const { result } = renderHookWithApp(() => useDaysWithCompletedTasksQuery(), { url });
	expect(result.current.isLoading).toBe(true);
	await waitFor(() => expect(result.current.daysWithCompletedTasks).toBeDefined());
	return result;
};

describe('useDaysWithCompletedTasksQuery', () => {
	it('asks for the first page and gives the days back', async () => {
		const result = await loadAt('/completed-tasks');
		expect(requests).toEqual([
			{
				timezone: 'America/New_York',
				'sort-by': 'Newest',
				page: '0',
				'max-days-per-page': '7',
				'task-id-include-completed-tasks-from-subtasks': 'true',
			},
		]);
		expect(result.current).toMatchObject({ totalPages: 4, isLoading: false, isFetching: false });
		expect(result.current.daysWithCompletedTasks?.map(({ dateStr }) => dateStr)).toEqual(['January 05, 2026']);
	});

	it('sends the filters in the URL', async () => {
		await loadAt(
			'/completed-tasks?page=2&projects=p1,p2&to-do-list-apps=TickTick&search=tea&sort-by=Oldest' +
				'&start-date=Jan+5%2C+2026&end-date=Jan+11%2C+2026&task-id=task-1'
		);
		expect(requests).toHaveLength(1);
		expect(requests[0]).toMatchObject({
			page: '1',
			'projects-ticktick': 'p1,p2',
			'to-do-list-apps': 'TickTick',
			search: 'tea',
			'sort-by': 'Oldest',
			'start-date': 'Jan 5, 2026',
			'end-date': 'Jan 11, 2026',
			'task-id': 'task-1',
		});
	});

	it("follows the user's settings for the page", async () => {
		const completedTasks = { maxDaysPerPage: 14, taskIdIncludeCompletedTasksFromSubtasks: false };
		server.use(
			http.get(`${API_URL}/user-settings`, () =>
				HttpResponse.json(makeUserSettings({ pages: { completedTasks } }))
			)
		);
		await loadAt('/completed-tasks');
		expect(requests).toHaveLength(1);
		expect(requests[0]).toMatchObject({
			'max-days-per-page': '14',
			'task-id-include-completed-tasks-from-subtasks': 'false',
		});
	});
});
