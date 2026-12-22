import { act, waitFor } from '@testing-library/react';
import { saveAs } from 'file-saver';
import JSZip from 'jszip';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../../mocks/handlers';
import { server } from '../../../mocks/server';
import { useUserSettingsContext } from '../../../pages/focus-records/useUserSettingsContext';
import { useGetProjectsQuery } from '../../../services/resources/projectsApi';
import { makeFocusRecord, makeUserSettings } from '../../../test-utils/fixtures';
import { renderHookWithApp } from '../../../test-utils/render';
import useExportFocusRecords from './useExportFocusRecords';

vi.mock('file-saver', () => ({ saveAs: vi.fn() }));

const writeText = vi.fn<(text: string) => Promise<void>>();
let requests: Record<string, string>[];
let answer: unknown;

const setSettings = (focusRecords: Record<string, unknown>) =>
	server.use(
		http.get(`${API_URL}/user-settings`, () => HttpResponse.json(makeUserSettings({ pages: { focusRecords } })))
	);

beforeEach(() => {
	vi.mocked(saveAs).mockClear();
	writeText.mockClear();
	vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText } }));
	requests = [];
	server.use(
		http.get(`${API_URL}/focus-records/export`, ({ request }) => {
			requests.push(Object.fromEntries(new URL(request.url).searchParams));
			return HttpResponse.json(answer as object);
		})
	);
});

const renderExport = async (url = '/focus-records') => {
	const { result } = renderHookWithApp(
		() => {
			const { isLoadingGetUserSettings } = useUserSettingsContext();
			const { data: projects } = useGetProjectsQuery();
			return { ...useExportFocusRecords(), isReady: !isLoadingGetUserSettings && !!projects };
		},
		{ url }
	);
	await waitFor(() => expect(result.current.isReady).toBe(true));
	return result;
};

// The text without blank lines. Newer Node versions put a special space before AM/PM.
const toLines = (text: string) =>
	text
		.replaceAll('\u202f', ' ')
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
const copy = async (url?: string) => {
	const result = await renderExport(url);
	await act(() => result.current.handleCopyToClipboard());
	return toLines(writeText.mock.calls[0][0]);
};

describe('exporting focus records', () => {
	const joyful = makeFocusRecord({ note: 'Went well', emotions: [{ emotion: 'joy', score: 0.9 }] });
	const overnight = makeFocusRecord({
		id: 'record-2',
		startTime: '2026-01-07T04:30:00.000Z',
		endTime: '2026-01-07T05:15:00.000Z',
		duration: 2700,
		tasks: [],
	});

	beforeEach(() => {
		answer = { records: [joyful, overnight], totalDuration: 6300 };
	});

	const EXPECTED = [
		'# Focus Records (2) - 1h45m',
		'### Applied Filters',
		'None',
		'---',
		'### 📅 January 5, 2026 - 10:00 AM - 11:00 AM (1h)',
		'📝 Task 1: 10:00 AM - 11:00 AM',
		'Went well',
		'###### ❤️ Emotions',
		'- 🟡 JOY - 90%',
		'---',
		'### 📅 January 6, 2026 - January 7, 2026 - 11:30 PM - 12:15 AM (45m)',
		'###### ❤️ Emotions',
		'- ⚫ NONE',
	];

	it('copies every record as Markdown', async () => {
		expect(await copy()).toEqual(EXPECTED);
		expect(saveAs).not.toHaveBeenCalled();
	});

	it('saves the same text as one file', async () => {
		const result = await renderExport();
		await act(() => result.current.downloadSingleMarkdownFile());
		const { name, data } = await savedFile();
		expect(name).toBe('focus_records.md');
		expect(toLines(new TextDecoder().decode(data))).toEqual(EXPECTED);
	});

	it('exports only what the filters in the URL match, and lists them', async () => {
		const lines = await copy(
			'/focus-records?search=tea&projects=project-1,unknown&sort-by=Oldest&focus-apps=TickTick' +
				'&start-date=Jan+5%2C+2026&end-date=Jan+11%2C+2026&page=3'
		);
		expect(requests).toHaveLength(1);
		expect(requests[0]).toMatchObject({
			search: 'tea',
			'projects-ticktick': 'project-1,unknown',
			'start-date': 'Jan 5, 2026',
			'group-by': 'none',
		});
		expect(requests[0]).not.toHaveProperty('page');
		expect(lines.slice(1, lines.indexOf('---'))).toEqual([
			'### Applied Filters',
			'**Sort By:** Oldest',
			'**Search Text:** tea',
			'**Date Range:** Jan 5, 2026 - Jan 11, 2026',
			'**Focus Apps:** TickTick',
			'**Projects (TickTick):** Project 1, unknown',
		]);
	});

	it.fails.each([
		'emotions=joy',
		'general=with-notes',
		'interval-start-date=Jan+5%2C+2026&interval-end-date=Jan+6%2C+2026',
	])('does not say "None" when filtered by ?%s (known bug)', async (query) => {
		expect(await copy(`/focus-records?${query}`)).not.toContain('None');
	});

	it('follows the settings: no emotions per record, but emotion counts and note totals', async () => {
		setSettings({ showFocusRecordEmotions: false, showEmotionCount: true, showNoteStats: true });
		answer = {
			records: [joyful],
			totalDuration: 3600,
			emotionCounts: { fear: 1, joy: 1200, anger: 1 },
			noteStats: { totalCharacters: 1234, totalWords: 200 },
		};
		expect(await copy()).toEqual([
			'# Focus Records (1) - 1h',
			'### Notes',
			'- 1,234 characters',
			'- 200 words',
			'### Applied Filters',
			'None',
			'### Emotion Counts',
			'- 🟡 JOY - 1,200x',
			'- 🔴 ANGER - 1x',
			'- 🟣 FEAR - 1x',
			'---',
			'### 📅 January 5, 2026 - 10:00 AM - 11:00 AM (1h)',
			'📝 Task 1: 10:00 AM - 11:00 AM',
			'Went well',
		]);
	});

	it('copies and saves nothing when the export fails', async () => {
		server.use(http.get(`${API_URL}/focus-records/export`, () => new HttpResponse(null, { status: 500 })));
		const result = await renderExport();
		await act(() => result.current.handleCopyToClipboard());
		await act(() => result.current.downloadSingleMarkdownFile());
		await act(() => result.current.downloadZipFolderOfGroupedFocusRecords('project'));
		expect(writeText).not.toHaveBeenCalled();
		expect(saveAs).not.toHaveBeenCalled();
	});
});

describe('exporting focus records in groups', () => {
	const group = (groupName: string, totalDuration: number, records = [makeFocusRecord()]) => ({
		groupName,
		totalDuration,
		records,
	});

	it('saves a zip with a file per project, most focused first', async () => {
		vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 7, 14, 44) });
		answer = { grouped: { a: group('Reading/Writing', 1800), b: group('Work', 5400) } };
		const result = await renderExport('/focus-records?search=tea');
		await act(() => result.current.downloadZipFolderOfGroupedFocusRecords('project'));

		expect(requests[0]).toMatchObject({ 'group-by': 'project', search: 'tea' });
		const { name, files, texts } = await savedZip();
		expect(name).toBe('FocusRecords_January_7_2026_2_44PM.zip');
		// The slash would otherwise make a folder
		expect(files).toEqual(['1_Work_1h30m_.md', '2_Reading-Writing_30m_.md']);
		expect(texts[1].slice(0, 5)).toEqual([
			'# Reading/Writing - Focus Records (1) - 30m',
			'### Applied Filters',
			'**Search Text:** tea',
			'---',
			'### 📅 January 5, 2026 - 10:00 AM - 11:00 AM (1h)',
		]);
	});

	it('names emotion files with their emoji', async () => {
		answer = { grouped: { joy: group('JOY', 3600) } };
		const result = await renderExport();
		await act(() => result.current.downloadZipFolderOfGroupedFocusRecords('emotion'));
		expect((await savedZip()).files).toEqual(['1_🟡_JOY_1h_.md']);
	});

	const exportNotes = async (...notes: string[]) => {
		setSettings({ showNoteStats: true });
		answer = {
			grouped: {
				a: group(
					'Work',
					3600,
					notes.map((note) => makeFocusRecord({ note }))
				),
			},
		};
		const result = await renderExport();
		await act(() => result.current.downloadZipFolderOfGroupedFocusRecords('project'));
		return (await savedZip()).texts[0];
	};

	it("counts each group's own notes", async () => {
		// 7 + 3 characters
		const text = await exportNotes('one two', '', 'six');
		expect(text.slice(1, 4)).toEqual(['### Notes', '- 10 characters', '- 3 words']);
	});

	it.fails('counts words on separate lines separately (known bug)', async () => {
		expect(await exportNotes('one\ntwo')).toContain('- 2 words');
	});
});
