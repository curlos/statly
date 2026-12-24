import { waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import store from '../../store/store';
import { GUEST_TOKEN, logIn } from '../../test-utils/render';
import { deleteApi } from './deleteApi';
import { focusRecordsApi } from './focusRecordsApi';
import { projectsApi } from './projectsApi';
import { statsApi } from './statsApi';
import { streaksApi } from './streaksApi';
import { tasksApi } from './tasksApi';
import { userSettingsApi } from './userSettingsApi';
import { usersApi } from './usersApi';

const { dispatch } = store;
const { deleteFocusRecord, deleteFocusRecords, deleteTasks, bulkDeleteTasks } = deleteApi.endpoints;
const { deleteProjects, deleteProjectGroups, deleteAllDocuments } = deleteApi.endpoints;

let counts: Record<string, number>;
let writes: { method: string; path: string; body: string }[];
let writeStatus: number;

beforeEach(() => {
	counts = {};
	writes = [];
	writeStatus = 200;
	logIn();
	server.use(
		http.get(`${API_URL}/*`, ({ request }) => {
			const path = new URL(request.url).pathname;
			counts[path] = (counts[path] ?? 0) + 1;
			return HttpResponse.json(path.startsWith('/projects') ? [] : {});
		}),
		http.all(`${API_URL}/*`, async ({ request }) => {
			writes.push({ method: request.method, path: new URL(request.url).pathname, body: await request.text() });
			return HttpResponse.json({ message: 'Answer' }, { status: writeStatus });
		})
	);
});

// Everything the app could have on screen
const LOADERS: Record<string, () => Promise<unknown>> = {
	'/focus-records': () => dispatch(focusRecordsApi.endpoints.getFocusRecords.initiate({})),
	'/focus-records/export': () => dispatch(focusRecordsApi.endpoints.getFocusRecordsExport.initiate({})),
	'/focus-records/all': () => dispatch(focusRecordsApi.endpoints.getAllFocusRecords.initiate()),
	'/focus-records/medals': () => dispatch(focusRecordsApi.endpoints.getFocusMedals.initiate({})),
	'/focus-records/challenges': () => dispatch(focusRecordsApi.endpoints.getFocusChallenges.initiate({})),
	'/stats/focus': () => dispatch(statsApi.endpoints.getFocusStats.initiate({})),
	'/streaks/today': () => dispatch(streaksApi.endpoints.getStreaksToday.initiate({})),
	'/streaks/history': () => dispatch(streaksApi.endpoints.getStreakHistory.initiate({})),
	'/streaks/combined': () => dispatch(streaksApi.endpoints.getCombinedStreakHistory.initiate({})),
	'/tasks/days-with-completed-tasks': () => dispatch(tasksApi.endpoints.getDaysWithCompletedTasks.initiate({})),
	'/tasks/days-with-completed-tasks/export': () =>
		dispatch(tasksApi.endpoints.getDaysWithCompletedTasksExport.initiate({})),
	'/tasks/all': () => dispatch(tasksApi.endpoints.getAllTasks.initiate()),
	'/tasks/medals': () => dispatch(tasksApi.endpoints.getTasksMedals.initiate({})),
	'/tasks/challenges': () => dispatch(tasksApi.endpoints.getTasksChallenges.initiate({})),
	'/stats/tasks': () => dispatch(statsApi.endpoints.getTasksStats.initiate({})),
	'/stats/overview': () => dispatch(statsApi.endpoints.getOverviewStats.initiate({})),
	'/stats/source-counts': () => dispatch(statsApi.endpoints.getSourceCounts.initiate()),
	'/user-settings/document-counts': () => dispatch(userSettingsApi.endpoints.getDocumentCounts.initiate(undefined)),
	'/projects': () => dispatch(projectsApi.endpoints.getProjects.initiate()),
	'/projects/project-groups': () => dispatch(projectsApi.endpoints.getProjectGroups.initiate()),
	'/users/logged-in-user': () => dispatch(usersApi.endpoints.getLoggedInUser.initiate()),
};

const FOCUS = Object.keys(LOADERS).filter(
	(path) => path.startsWith('/focus-records') || ['/stats/focus', '/streaks/today', '/streaks/history'].includes(path)
);
const TASKS = Object.keys(LOADERS).filter((path) => path.startsWith('/tasks') || path === '/stats/tasks');
const TOTALS = ['/stats/overview', '/user-settings/document-counts'];

const loadEverything = async () => {
	await Promise.all(Object.values(LOADERS).map((load) => load()));
	// Loading projects also loads the settings, so only what is listed above is compared
	Object.keys(LOADERS).forEach((path) => expect([path, counts[path]]).toEqual([path, 1]));
};
const fetchedAgain = () => Object.keys(LOADERS).filter((path) => counts[path] > 1);
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

const DELETES: [string, () => Promise<unknown>, string, string[]][] = [
	['one focus record', () => dispatch(deleteFocusRecord.initiate('r1')), 'DELETE /delete/focus-record/r1', FOCUS],
	[
		'all focus records',
		() => dispatch(deleteFocusRecords.initiate(undefined)),
		'DELETE /delete/focus-records',
		FOCUS,
	],
	['all tasks', () => dispatch(deleteTasks.initiate(undefined)), 'DELETE /delete/tasks', TASKS],
	['some tasks', () => dispatch(bulkDeleteTasks.initiate(['t1', 't2'])), 'POST /delete/tasks/bulk-delete', TASKS],
	['projects', () => dispatch(deleteProjects.initiate(undefined)), 'DELETE /delete/projects', ['/projects']],
	[
		'project groups',
		() => dispatch(deleteProjectGroups.initiate(undefined)),
		'DELETE /delete/project-groups',
		['/projects/project-groups'],
	],
	[
		'everything',
		() => dispatch(deleteAllDocuments.initiate(undefined)),
		'DELETE /delete/all',
		[...FOCUS, ...TASKS, '/projects', '/projects/project-groups'],
	],
];

describe('deleting data', () => {
	it.each(DELETES)('fetches what changed again after deleting %s', async (_name, remove, request, changed) => {
		await loadEverything();
		await remove();

		expect(writes.map(({ method, path }) => `${method} ${path}`)).toEqual([request]);
		await waitFor(() => expect(fetchedAgain()).toEqual(expect.arrayContaining([...changed, ...TOTALS])));
	});

	it('leaves tasks and projects alone after deleting focus records', async () => {
		await loadEverything();
		await dispatch(deleteFocusRecords.initiate(undefined));
		await waitFor(() => expect(fetchedAgain()).toContain('/focus-records'));
		await settle();
		expect(fetchedAgain().filter((path) => /^\/(tasks|projects|users)/.test(path))).toEqual([]);
	});

	it.each(DELETES)('fetches nothing again when deleting %s fails', async (_name, remove) => {
		await loadEverything();
		writeStatus = 500;
		await remove();
		await settle();
		expect(writes).toHaveLength(1);
		expect(fetchedAgain()).toEqual([]);
	});

	it('sends the ids of the tasks to delete', async () => {
		await dispatch(bulkDeleteTasks.initiate(['t1', 't2']));
		expect(JSON.parse(writes[0].body)).toEqual({ taskIds: ['t1', 't2'] });
	});

	it.fails('fetches the combined streak again after deleting focus records (known bug)', async () => {
		await loadEverything();
		await dispatch(deleteFocusRecords.initiate(undefined));
		await waitFor(() => expect(fetchedAgain()).toContain('/streaks/combined'));
	});

	it.fails('fetches the number of records per app again after deleting everything (known bug)', async () => {
		await loadEverything();
		await dispatch(deleteAllDocuments.initiate(undefined));
		await waitFor(() => expect(fetchedAgain()).toContain('/stats/source-counts'));
	});
});

describe('other changes', () => {
	it('fetches focus data again after rechecking which records cross midnight', async () => {
		await loadEverything();
		await dispatch(focusRecordsApi.endpoints.revalidateCrossesMidnight.initiate({ timezone: 'America/New_York' }));
		expect(JSON.parse(writes[0].body)).toEqual({ timezone: 'America/New_York' });
		await waitFor(() => expect(fetchedAgain()).toEqual(expect.arrayContaining(FOCUS)));
	});

	it.each([
		['a normal user', undefined],
		['a guest', GUEST_TOKEN],
	])('fetches all streaks again after %s changes a setting', async (_name, token) => {
		logIn(token);
		await loadEverything();
		await dispatch(userSettingsApi.endpoints.editUserSettings.initiate({ defaultDateRangeInterval: 'Week' }));
		await waitFor(() =>
			expect(fetchedAgain()).toEqual(['/streaks/today', '/streaks/history', '/streaks/combined'])
		);
	});

	it.each([
		[200, ['/users/logged-in-user']],
		[500, []],
	])('fetches the user again after a profile change only if it worked (%i)', async (status, expected) => {
		await loadEverything();
		writeStatus = status;
		await dispatch(usersApi.endpoints.updateUserProfile.initiate(new FormData()));
		await settle();
		expect(fetchedAgain()).toEqual(expected);
	});
});
