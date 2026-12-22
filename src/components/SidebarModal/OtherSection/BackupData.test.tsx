import { fireEvent, screen, waitFor } from '@testing-library/react';
import JSZip from 'jszip';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../../mocks/handlers';
import { server } from '../../../mocks/server';
import { makeFocusRecord, makeProject, makeTask, makeUserSettings } from '../../../test-utils/fixtures';
import { renderWithApp } from '../../../test-utils/render';
import BackupData from './BackupData';

const { saveAs } = vi.hoisted(() => ({ saveAs: vi.fn() }));
vi.mock('file-saver', () => ({ default: { saveAs } }));

const readBlob = (blob: Blob) =>
	new Promise<string>((resolve) => {
		const reader = new FileReader();
		reader.onload = () => resolve((reader.result as string).split(',')[1]);
		reader.readAsDataURL(blob);
	});

interface BackupFile {
	chunkInfo: { chunkNumber: number; totalChunks: number; itemsInChunk: number; totalItems: number };
	response: { id: string }[];
}

// Clicks the button and opens the zip it saves
const backUp = async () => {
	renderWithApp(<BackupData />);
	fireEvent.click(screen.getByRole('button'));
	await waitFor(() => expect(saveAs).toHaveBeenCalledTimes(1), { timeout: 5000 });
	const [blob, name] = saveAs.mock.calls[0];
	const zip = await JSZip.loadAsync(await readBlob(blob), { base64: true });
	const files: Record<string, BackupFile> = {};
	for (const [path, entry] of Object.entries(zip.files)) {
		if (!entry.dir) files[path] = JSON.parse(await entry.async('string'));
	}
	return { name, files, folders: Object.keys(zip.files).filter((path) => path.endsWith('/')) };
};

// Tasks numbered from first to last, with both included
const makeTasks = (first: number, last: number) =>
	Array.from({ length: last - first + 1 }, (_, i) => makeTask({ id: `task-${first + i}` }));

const servePages = (path: string, pages: Record<string, object[] | 'error'>) =>
	server.use(
		http.get(`${API_URL}${path}`, ({ request }) => {
			const data = pages[new URL(request.url).searchParams.get('page') as string];
			return data === 'error'
				? HttpResponse.json({ message: 'No' }, { status: 500 })
				: HttpResponse.json({ data, totalPages: Object.keys(pages).length });
		})
	);

beforeEach(() => {
	saveAs.mockClear();
	servePages('/tasks/all', { 1: [makeTask()] });
	servePages('/focus-records/all', { 1: [makeFocusRecord()] });
	server.use(
		http.get(`${API_URL}/custom-images`, () => HttpResponse.json([{ id: 'image-1' }])),
		http.get(`${API_URL}/custom-image-folders`, () => HttpResponse.json([]))
	);
});

describe('backing up', () => {
	it('saves a zip with a folder for each kind of data', async () => {
		const { name, files, folders } = await backUp();
		expect(name).toMatch(/^Backup_All_Data_.+\.zip$/);
		expect(folders.sort()).toEqual([
			'custom-image-folders/',
			'custom-images/',
			'focus-records/',
			'project-groups/',
			'projects/',
			'tasks/',
			'user-settings/',
		]);
		const contents = Object.fromEntries(Object.entries(files).map(([path, { response }]) => [path, response]));
		expect(contents).toEqual({
			'tasks/tasks_1.json': [makeTask()],
			'focus-records/focus-records_1.json': [makeFocusRecord()],
			'projects/projects_1.json': [makeProject()],
			'user-settings/user-settings_1.json': [makeUserSettings()],
			'custom-images/custom-images_1.json': [{ id: 'image-1' }],
		});
	});

	it('gets every page, keeps each item once, and saves 1000 per file', async () => {
		// Task 1500 is on both pages, so there are 2500 different tasks
		servePages('/tasks/all', { 1: makeTasks(1, 1500), 2: makeTasks(1500, 2500) });
		const { files } = await backUp();
		const taskFiles = [1, 2, 3].map((number) => files[`tasks/tasks_${number}.json`]);

		expect(Object.keys(files).filter((path) => path.startsWith('tasks/'))).toHaveLength(3);
		expect(taskFiles.map(({ chunkInfo }) => chunkInfo)).toEqual([
			{ chunkNumber: 1, totalChunks: 3, itemsInChunk: 1000, totalItems: 2500 },
			{ chunkNumber: 2, totalChunks: 3, itemsInChunk: 1000, totalItems: 2500 },
			{ chunkNumber: 3, totalChunks: 3, itemsInChunk: 500, totalItems: 2500 },
		]);
		expect(taskFiles.map(({ response }) => response[0].id)).toEqual(['task-1', 'task-1001', 'task-2001']);
		expect(new Set(taskFiles.flatMap(({ response }) => response.map(({ id }) => id))).size).toBe(2500);
	});

	it.fails("doesn't save a backup with tasks missing when some fail to load (known bug)", async () => {
		servePages('/tasks/all', { 1: makeTasks(1, 2), 2: 'error' });
		renderWithApp(<BackupData />);
		fireEvent.click(screen.getByRole('button'));
		// Plenty of time for the backup to be saved, which it shouldn't be
		await vi.waitFor(() => expect(saveAs).toHaveBeenCalled(), { timeout: 5000 }).catch(() => undefined);
		expect(saveAs).not.toHaveBeenCalled();
	});
});
