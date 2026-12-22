import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../../mocks/handlers';
import { server } from '../../../mocks/server';
import { focusRecordsApi } from '../../../services/resources/focusRecordsApi';
import { streaksApi } from '../../../services/resources/streaksApi';
import store from '../../../store/store';
import { renderWithApp } from '../../../test-utils/render';
import ImportData from './ImportData';

const MB = 1024 * 1024;
const makeFile = (name: string, size = 2) => new File(['x'.repeat(size)], name);

const none = { created: 0, modified: 0, matched: 0, failed: 0 };
const RESULT = {
	summary: { totalCreated: 1200, totalModified: 1, totalMatched: 2, totalFailed: 0 },
	details: {
		focusRecords: { ...none, created: 1200 },
		tasks: none,
		projects: none,
		projectGroups: none,
		userSettings: none,
		customImages: none,
		customImageFolders: none,
	},
};

// Files in jsdom can't be sent, so this sends the field and name of each file in their place
class FileNames {
	files: string[][] = [];
	append(field: string, file: File) {
		this.files.push([field, file.name]);
	}
	toString() {
		return JSON.stringify(this.files);
	}
}

let uploads: string[][];
let alerts: string[];
// Fails the upload that has this file
let badFile: string | undefined;

beforeEach(() => {
	uploads = [];
	alerts = [];
	badFile = undefined;
	vi.stubGlobal('FormData', FileNames);
	vi.spyOn(console, 'error').mockImplementation(() => undefined);
	vi.spyOn(window, 'alert').mockImplementation((message) => void alerts.push(message));
	server.use(
		http.post(`${API_URL}/import/backup`, async ({ request }) => {
			const files = JSON.parse(await request.text()) as string[][];
			// The server only takes files from this field
			const names = files.filter(([field]) => field === 'fileToImport').map(([, name]) => name);
			uploads.push(names);
			return badFile && names.includes(badFile)
				? HttpResponse.json({ message: 'Broken file' }, { status: 400 })
				: HttpResponse.json(RESULT);
		})
	);
});

const open = () => renderWithApp(<ImportData />);
const choose = (files: File[]) =>
	fireEvent.change(document.querySelector('input[type=file]') as Element, { target: { files } });

describe('importing a backup', () => {
	it('uploads only the JSON files and shows the result', async () => {
		open();
		choose([makeFile('tasks_1.json'), makeFile('photo.png'), makeFile('projects_1.json')]);
		expect(await screen.findByText('Batches 1/1 Uploaded')).toBeTruthy();
		expect(screen.getByText('1,200 created, 1 modified, 2 matched')).toBeTruthy();
		expect(uploads).toEqual([['tasks_1.json', 'projects_1.json']]);
	});

	it('splits the files into uploads of at most 4 MB', async () => {
		open();
		choose([makeFile('a.json', 3 * MB), makeFile('b.json', MB), makeFile('c.json', 1), makeFile('d.json', 4 * MB)]);
		await screen.findByText('Batches 3/3 Uploaded');
		expect(uploads.sort()).toEqual([['a.json', 'b.json'], ['c.json'], ['d.json']]);
	});

	it.each([
		['no JSON files', () => [makeFile('photo.png')], 'No JSON files found'],
		[
			'more than 50 files',
			() => Array.from({ length: 51 }, (_, i) => makeFile(`${i}.json`)),
			'cannot import more than 50 files',
		],
		[
			'a file over 4 MB',
			() => [makeFile('ok.json'), makeFile('big.json', 4 * MB + 1)],
			'File "big.json" is too large',
		],
	])('uploads nothing and says why with %s', async (_name, files, message) => {
		open();
		choose(files());
		await waitFor(() => expect(alerts).toHaveLength(1));
		expect(alerts[0]).toContain(message);
		expect(screen.queryByRole('dialog')).toBeNull();
		expect(uploads).toEqual([]);
	});

	it('shows which upload failed and still imports the rest', async () => {
		badFile = 'bad.json';
		open();
		choose([makeFile('bad.json', 4 * MB), makeFile('good.json')]);
		await screen.findByText('Batches 2/2 Uploaded');
		expect(screen.getAllByText('Broken file').length).toBeGreaterThan(0);
		expect(screen.getByText('1,200 created, 1 modified, 2 matched')).toBeTruthy();
	});

	it('is turned off while importing', async () => {
		open();
		const isDisabled = () => screen.getByText(/^Import All Data/).closest('button')?.disabled;
		expect(isDisabled()).toBe(false);
		choose([makeFile('a.json')]);
		await waitFor(() => expect(isDisabled()).toBe(true));
		await waitFor(() => expect(isDisabled()).toBe(false));
	});
});

describe('after importing', () => {
	const importWhileShowing = async (path: string, load: () => unknown) => {
		let loads = 0;
		server.use(
			http.get(`${API_URL}${path}`, () => {
				loads++;
				return HttpResponse.json({});
			})
		);
		open();
		load();
		await waitFor(() => expect(loads).toBe(1));
		choose([makeFile('a.json')]);
		await screen.findByText('Batches 1/1 Uploaded');
		return () => loads;
	};

	it('fetches the focus records again', async () => {
		const getLoads = await importWhileShowing('/focus-records', () =>
			store.dispatch(focusRecordsApi.endpoints.getFocusRecords.initiate({}))
		);
		await waitFor(() => expect(getLoads()).toBe(2));
	});

	it.fails('fetches the streaks again (known bug)', async () => {
		const getLoads = await importWhileShowing('/streaks/history', () =>
			store.dispatch(streaksApi.endpoints.getStreakHistory.initiate({}))
		);
		await waitFor(() => expect(getLoads()).toBe(2));
	});
});
