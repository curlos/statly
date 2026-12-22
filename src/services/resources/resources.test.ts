import { waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import store from '../../store/store';
import { makeProject, makeUserSettings } from '../../test-utils/fixtures';
import { logIn } from '../../test-utils/render';
import { focusRecordsApi } from './focusRecordsApi';
import { projectsApi } from './projectsApi';
import { statsApi } from './statsApi';
import { tasksApi } from './tasksApi';
import { userSettingsApi } from './userSettingsApi';

const { dispatch, getState } = store;
beforeEach(() => {
	logIn();
});

describe('projects', () => {
	const projects = [
		makeProject({ id: 'ticktick' }),
		{ id: 'inbox', name: 'Inbox' },
		{ id: 'todoist', name: 'T', source: 'ProjectTodoist' },
		{ id: 'session', name: 'S', source: 'ProjectSession' },
	];
	const load = () => dispatch(projectsApi.endpoints.getProjects.initiate());
	const ids = (list?: unknown[]) => (list as { id: string }[] | undefined)?.map(({ id }) => id);

	it('sorts projects by app, and counts the TickTick inbox as a TickTick project', async () => {
		server.use(
			http.get(`${API_URL}/projects`, () => HttpResponse.json(projects)),
			http.get(`${API_URL}/user-settings`, () =>
				HttpResponse.json(makeUserSettings({ tickTickInboxProjectId: 'inbox' }))
			)
		);
		const { data } = await load();
		expect(ids(data?.projects)).toEqual(['ticktick', 'inbox', 'todoist', 'session']);
		expect(ids(data?.projectsTickTick)).toEqual(['ticktick', 'inbox']);
		expect(ids(data?.projectsTodoist)).toEqual(['todoist']);
		expect(ids(data?.projectsSession)).toEqual(['session']);
		expect(data?.projectsById.todoist).toEqual(projects[2]);
		expect(Object.keys(data?.projectsSessionById ?? {})).toEqual(['session']);
	});

	it('still loads projects when the settings fail to load', async () => {
		server.use(
			http.get(`${API_URL}/projects`, () => HttpResponse.json(projects)),
			http.get(`${API_URL}/user-settings`, () => HttpResponse.json({ message: 'No' }, { status: 500 }))
		);
		const { data } = await load();
		expect(ids(data?.projectsTickTick)).toEqual(['ticktick']);
	});

	it('gives the error when projects fail to load', async () => {
		server.use(http.get(`${API_URL}/projects`, () => HttpResponse.json({ message: 'No' }, { status: 500 })));
		expect((await load()).error).toEqual({ status: 500, data: { message: 'No' } });
	});

	it('gives project groups as a list and by id', async () => {
		const groups = [
			{ id: 'g1', name: 'Work' },
			{ id: 'g2', name: 'Home' },
		];
		server.use(http.get(`${API_URL}/projects/project-groups`, () => HttpResponse.json(groups)));
		const { data } = await dispatch(projectsApi.endpoints.getProjectGroups.initiate());
		expect(data).toEqual({ projectGroups: groups, projectGroupsById: { g1: groups[0], g2: groups[1] } });
	});
});

describe('filters in the request', () => {
	const cases: [string, () => Promise<unknown>, string, Record<string, string>][] = [
		[
			'focus records',
			() => dispatch(focusRecordsApi.endpoints.getFocusRecords.initiate({ page: 2, search: '' })),
			'/focus-records',
			{ page: '2' },
		],
		[
			'tasks, with the time zone',
			() => dispatch(tasksApi.endpoints.getDaysWithCompletedTasks.initiate({ page: 2 })),
			'/tasks/days-with-completed-tasks',
			{ page: '2', timezone: 'America/New_York' },
		],
		[
			'the tasks export, with the time zone',
			() => dispatch(tasksApi.endpoints.getDaysWithCompletedTasksExport.initiate({ projectId: 'p1' })),
			'/tasks/days-with-completed-tasks/export',
			{ projectId: 'p1', timezone: 'America/New_York' },
		],
		[
			'stats',
			() => dispatch(statsApi.endpoints.getFocusStats.initiate({ projectId: 'p1', taskId: undefined })),
			'/stats/focus',
			{ projectId: 'p1' },
		],
	];

	it.each(cases)('sends only the ones in use for %s', async (_name, load, path, expected) => {
		let params;
		server.use(
			http.get(`${API_URL}${path}`, ({ request }) => {
				params = Object.fromEntries(new URL(request.url).searchParams);
				return HttpResponse.json({});
			})
		);
		await load();
		expect(params).toEqual(expected);
	});
});

describe('changing a setting', () => {
	const shown = () => userSettingsApi.endpoints.getUserSettings.select()(getState()).data?.userSettings;
	const edit = (payload: object) => dispatch(userSettingsApi.endpoints.editUserSettings.initiate(payload));

	it('shows immediately, and stays once saved', async () => {
		let saved = makeUserSettings();
		server.use(
			http.get(`${API_URL}/user-settings`, () => HttpResponse.json(saved)),
			http.put(`${API_URL}/user-settings/edit`, async ({ request }) => {
				saved = { ...saved, ...((await request.json()) as object) };
				await delay(50);
				return HttpResponse.json(saved);
			})
		);
		await dispatch(userSettingsApi.endpoints.getUserSettings.initiate());
		const saving = edit({ defaultDateRangeInterval: 'Week' });
		expect(shown()?.defaultDateRangeInterval).toBe('Week');

		await saving;
		expect(shown()?.defaultDateRangeInterval).toBe('Week');
		expect(shown()?.pages?.focusRecords?.maxFocusRecordsPerPage).toBe(25);
	});

	it('is undone when saving fails', async () => {
		server.use(
			http.put(`${API_URL}/user-settings/edit`, () => HttpResponse.json({ message: 'No' }, { status: 400 }))
		);
		await dispatch(userSettingsApi.endpoints.getUserSettings.initiate());
		const saving = edit({ 'pages.focusRecords.maxFocusRecordsPerPage': 99, defaultDateRangeInterval: 'Week' });
		expect(shown()?.pages?.focusRecords?.maxFocusRecordsPerPage).toBe(99);

		await saving;
		await waitFor(() => expect(shown()?.pages?.focusRecords?.maxFocusRecordsPerPage).toBe(25));
		expect(shown()?.defaultDateRangeInterval).toBe('All');
	});
});
