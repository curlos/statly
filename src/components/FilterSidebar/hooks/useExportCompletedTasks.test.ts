import { act, waitFor } from '@testing-library/react';
import { saveAs } from 'file-saver';
import JSZip from 'jszip';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../../mocks/handlers';
import { server } from '../../../mocks/server';
import { useUserSettingsContext } from '../../../pages/focus-records/useUserSettingsContext';
import { useGetProjectsQuery } from '../../../services/resources/projectsApi';
import { makeProject, makeTask, makeUserSettings } from '../../../test-utils/fixtures';
import { renderHookWithApp } from '../../../test-utils/render';
import useExportCompletedTasks from './useExportCompletedTasks';

vi.mock('file-saver', () => ({ saveAs: vi.fn() }));

const writeText = vi.fn<(text: string) => Promise<void>>();
let requests: Record<string, string>[];
let answer: unknown;

beforeEach(() => {
	vi.mocked(saveAs).mockClear();
	writeText.mockReset();
	vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText } }));
	requests = [];
	server.use(
		http.get(`${API_URL}/projects`, () =>
			HttpResponse.json([makeProject({ name: 'Work' }), makeProject({ id: 'project-2', name: 'Home/Garden' })])
		),
		http.get(`${API_URL}/tasks/days-with-completed-tasks/export`, ({ request }) => {
			requests.push(Object.fromEntries(new URL(request.url).searchParams));
			return HttpResponse.json(answer as object);
		})
	);
});

const renderExport = async (showIndentedTasks: boolean, url = '/completed-tasks') => {
	server.use(
		http.get(`${API_URL}/user-settings`, () =>
			HttpResponse.json(makeUserSettings({ pages: { completedTasks: { showIndentedTasks } } }))
		)
	);
	const { result } = renderHookWithApp(
		() => {
			const { isLoadingGetUserSettings } = useUserSettingsContext();
			const { data: projects } = useGetProjectsQuery();
			return { ...useExportCompletedTasks(), isReady: !isLoadingGetUserSettings && !!projects };
		},
		{ url }
	);
	await waitFor(() => expect(result.current.isReady).toBe(true));
	return result;
};

const toLines = (text: string) =>
	text
		.split('\n')
		.map((line) => line.trimEnd())
		.filter(Boolean);
const readBlob = (blob: Blob) =>
	new Promise<ArrayBuffer>((resolve) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result as ArrayBuffer);
		reader.readAsArrayBuffer(blob);
	});
const savedFile = async () => {
	const [blob, name] = vi.mocked(saveAs).mock.calls[0];
	return { name, data: await readBlob(blob as Blob) };
};
const savedZip = async () => {
	const { name, data } = await savedFile();
	const { files } = await JSZip.loadAsync(data);
	const texts = await Promise.all(Object.values(files).map((file) => file.async('string')));
	return { name, files: Object.keys(files), texts: texts.map(toLines) };
};

const done = makeTask({ id: 'a', title: 'Chapter 1' });
const wontDo = makeTask({ id: 'b', title: 'Chapter 2', status: -1 });
const day = (dateStr: string, tasks = [done]) => ({
	dateStr,
	taskCount: tasks.length,
	parentTasks: [{ name: 'Book', completedSubtasks: tasks }],
});

describe('exporting completed tasks', () => {
	const FLAT = { days: [day('January 07, 2026', [done, wontDo]), day('January 05, 2026')], totalTasks: 1003 };
	const FLAT_TEXT = [
		'# Completed Tasks (1,003)',
		'### Applied Filters',
		'None',
		'---',
		'### 📅 January 7, 2026 (2)',
		'📝 Book',
		'- [x] Chapter 1',
		'- ❌ Chapter 2',
		'---',
		'### 📅 January 5, 2026 (1)',
		'📝 Book',
		'- [x] Chapter 1',
	];

	const NESTED = {
		'January 07, 2026': {
			taskCount: 2,
			book: {
				directCompletedSubtasks: [done],
				parentDirectChildrenCompletedTasks: { part: { directCompletedSubtasks: [wontDo] } },
			},
		},
		ancestorTasksById: {
			book: { id: 'book', title: 'Book', projectId: 'project-1' },
			part: { id: 'part', title: 'Part 2', projectId: 'project-1' },
		},
		totalTasks: 2,
	};
	const NESTED_TEXT = [
		'# Completed Tasks (2)',
		'### Applied Filters',
		'None',
		'---',
		'### 📅 January 7, 2026 (2)',
		'- **Book** - (Work)',
		'  - [x] Chapter 1',
		'  - **Part 2** - (Work)',
		'    - ❌ Chapter 2',
	];

	it.each([
		['flat', false, FLAT, FLAT_TEXT],
		['nested', true, NESTED, NESTED_TEXT],
	])('copies and saves every day as a %s list', async (mode, showIndentedTasks, data, expected) => {
		answer = data;
		const result = await renderExport(showIndentedTasks);
		await act(async () => {
			expect(await result.current.handleCopyToClipboard()).toEqual({ success: true });
		});
		expect(toLines(writeText.mock.calls[0][0])).toEqual(expected);
		expect(requests[0]).toMatchObject({ 'export-mode': mode, 'group-by': 'none' });

		await act(() => result.current.downloadSingleMarkdownFile());
		const file = await savedFile();
		expect(file.name).toBe('completed_tasks.md');
		expect(toLines(new TextDecoder().decode(file.data))).toEqual(expected);
	});

	it('exports only what the filters in the URL match, and lists them', async () => {
		answer = FLAT;
		const url = '/completed-tasks?projects=project-1&to-do-list-apps=TickTick,Todoist&search=tea&page=2';
		const result = await renderExport(false, url);
		await act(async () => void (await result.current.handleCopyToClipboard()));
		expect(requests[0]).toMatchObject({ 'projects-ticktick': 'project-1', search: 'tea' });
		expect(requests[0]).not.toHaveProperty('page');
		expect(toLines(writeText.mock.calls[0][0]).slice(1, 5)).toEqual([
			'### Applied Filters',
			'**Search Text:** tea',
			'**To-Do List Apps:** TickTick, Todoist',
			'**Projects (TickTick):** Work',
		]);
	});

	it('says so when the browser refuses to copy', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		answer = FLAT;
		writeText.mockRejectedValue(new Error('denied'));
		const result = await renderExport(false);
		await act(async () => expect((await result.current.handleCopyToClipboard()).success).toBe(false));
	});

	it('copies and saves nothing when the export fails', async () => {
		server.use(
			http.get(`${API_URL}/tasks/days-with-completed-tasks/export`, () => new HttpResponse(null, { status: 500 }))
		);
		const result = await renderExport(false);
		await act(async () => expect((await result.current.handleCopyToClipboard()).success).toBe(false));
		await act(() => result.current.downloadSingleMarkdownFile());
		await act(() => result.current.downloadZipFolderOfGroupedCompletedTasks('project'));
		expect(writeText).not.toHaveBeenCalled();
		expect(saveAs).not.toHaveBeenCalled();
	});
});

describe('exporting completed tasks in groups', () => {
	it('saves a zip with a file per project, most tasks first', async () => {
		vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 7, 14, 44) });
		const group = (groupName: string, totalCompletedTasks: number) => ({
			groupName,
			totalCompletedTasks,
			days: [day('January 05, 2026')],
		});
		// 10 groups, so the numbers in the names get two digits
		answer = {
			grouped: Object.fromEntries(
				[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((count) => [`id-${count}`, group(`A/B ${count}`, count)])
			),
		};
		const result = await renderExport(false);
		await act(() => result.current.downloadZipFolderOfGroupedCompletedTasks('project'));

		expect(requests[0]).toMatchObject({ 'group-by': 'project', 'export-mode': 'flat' });
		const { name, files, texts } = await savedZip();
		expect(name).toBe('CompletedTasks_January_7_2026_2_44PM.zip');
		expect(files).toHaveLength(10);
		expect([files[0], files[9]]).toEqual(['01_A-B 10_(10).md', '10_A-B 1_(1).md']);
		expect(texts[0]).toEqual([
			'# A/B 10 - Completed Tasks (10)',
			'### Applied Filters',
			'None',
			'---',
			'### 📅 January 5, 2026 (1)',
			'📝 Book',
			'- [x] Chapter 1',
		]);
	});

	const nestedDay = (taskCount: number) => ({ taskCount, book: { directCompletedSubtasks: [done] } });
	const ancestorTasksById = { book: { id: 'book', title: 'Book', projectId: 'project-1' } };

	it('adds up the days of each project for nested lists', async () => {
		answer = {
			'project-2': { 'January 05, 2026': nestedDay(1) },
			'project-1': { 'January 05, 2026': nestedDay(1), 'January 06, 2026': nestedDay(2) },
			ancestorTasksById,
			totalTasks: 4,
		};
		const result = await renderExport(true);
		await act(() => result.current.downloadZipFolderOfGroupedCompletedTasks('project'));
		const { files, texts } = await savedZip();
		expect(files).toEqual(['1_Work_(3).md', '2_Home-Garden_(1).md']);
		expect(texts[0]).toEqual([
			'# Work - Completed Tasks (3)',
			'### Applied Filters',
			'None',
			'---',
			'### 📅 January 5, 2026 (1)',
			'- **Book** - (Work)',
			'  - [x] Chapter 1',
			'---',
			'### 📅 January 6, 2026 (2)',
			'- **Book** - (Work)',
			'  - [x] Chapter 1',
		]);
	});

	it('names files after the task when grouped by task', async () => {
		answer = { book: { 'January 05, 2026': nestedDay(1) }, ancestorTasksById, totalTasks: 1 };
		const result = await renderExport(true);
		await act(() => result.current.downloadZipFolderOfGroupedCompletedTasks('task'));
		expect(requests[0]).toMatchObject({ 'group-by': 'task', 'export-mode': 'nested' });
		expect((await savedZip()).files).toEqual(['1_Book_(1).md']);
	});
});
