import { act, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import { makeRing, makeUserSettings } from '../../test-utils/fixtures';
import { renderHookWithApp } from '../../test-utils/render';
import { applySettingsPatch } from '../../utils/settingsPatch';
import { useUserSettingsContext } from './useUserSettingsContext';

const CACHE_KEY = 'focusHoursGoalPageSettings';
type Settings = ReturnType<typeof makeUserSettings>;

// A server that remembers what is saved, like the real one
const serveSettings = (fields: Record<string, unknown> = {}) => {
	const saved = makeUserSettings(fields) as Settings & Record<string, unknown>;
	server.use(
		http.get(`${API_URL}/user-settings`, () => HttpResponse.json(saved)),
		http.put(`${API_URL}/user-settings/edit`, async ({ request }) => {
			applySettingsPatch(saved, (await request.json()) as Record<string, unknown>);
			return HttpResponse.json(saved);
		})
	);
	return saved;
};
const failSaving = () =>
	server.use(http.put(`${API_URL}/user-settings/edit`, () => HttpResponse.json({ message: 'No' }, { status: 500 })));

const openSettings = async () => {
	const app = renderHookWithApp(() => useUserSettingsContext());
	await waitFor(() => expect(app.result.current.isLoadingGetUserSettings).toBe(false));
	return app;
};

const ringA = makeRing({ id: 'a', name: 'A' });
const ringB = makeRing({ id: 'b', name: 'B' });
const ringOff = makeRing({ id: 'off', name: 'Off', isActive: false });
const withRings = (...rings: object[]) => ({ pages: { ...makeUserSettings().pages, focusHoursGoal: { rings } } });

describe('settings', () => {
	it('uses defaults for everything that was never set', async () => {
		serveSettings({ pages: undefined, defaultDateRangeInterval: undefined });
		const { result } = await openSettings();
		expect(result.current.focusRecordsPageSettings).toMatchObject({
			showFocusNotes: true,
			showMedals: false,
			maxFocusRecordsPerPage: 50,
			taskIdIncludeFocusRecordsFromSubtasks: true,
		});
		expect(result.current.completedTasksPageSettings).toMatchObject({ maxDaysPerPage: 7, showIndentedTasks: true });
		expect(result.current.focusHoursGoalPageSettings).toMatchObject({
			rings: [],
			currentRing: null,
			selectedRingId: null,
			showMultiRingViewForOneActiveRing: false,
		});
		expect(result.current.defaultDateRangeInterval).toBe('All');
		expect(result.current.defaultCustomStartDate).toBe('');
	});

	it('uses saved values over the defaults, also when they are off', async () => {
		serveSettings({
			pages: {
				focusRecords: { showFocusNotes: false, maxFocusRecordsPerPage: 10 },
				completedTasks: { showIndentedTasks: false },
			},
			defaultDateRangeInterval: 'Custom',
			defaultCustomStartDate: '2026-01-05',
		});
		const { result } = await openSettings();
		expect(result.current.focusRecordsPageSettings).toMatchObject({
			showFocusNotes: false,
			maxFocusRecordsPerPage: 10,
			showCompletedTasks: true,
		});
		expect(result.current.completedTasksPageSettings.showIndentedTasks).toBe(false);
		expect(result.current.defaultDateRangeInterval).toBe('Custom');
		expect(result.current.defaultCustomStartDate).toBe('2026-01-05');
	});

	it('changes one setting of a page and keeps all the others', async () => {
		const saved = serveSettings(withRings(ringA));
		const { result } = await openSettings();
		await act(() => result.current.handleUpdateUserSettingForPage('focusRecords', 'showFocusNotes', false));

		expect(saved.pages).toEqual({
			focusRecords: {
				maxFocusRecordsPerPage: 25,
				taskIdIncludeFocusRecordsFromSubtasks: true,
				showFocusNotes: false,
			},
			completedTasks: { maxDaysPerPage: 7 },
			focusHoursGoal: { rings: [ringA] },
		});
		await waitFor(() => expect(result.current.focusRecordsPageSettings.showFocusNotes).toBe(false));
	});

	it('keeps saved settings of the removed Forest page when another page changes', async () => {
		const forest = { landStyle: 'desert', hemisphere: 'southern', projectTrees: { a: 'maple_tree' } };
		const saved = serveSettings({ pages: { ...makeUserSettings().pages, forest } });
		const { result } = await openSettings();
		await act(() => result.current.handleUpdateUserSettingForPage('focusRecords', 'showFocusNotes', false));

		expect(saved.pages).toMatchObject({ forest, focusRecords: { showFocusNotes: false } });
	});

	it('keeps an earlier change to another page', async () => {
		const saved = serveSettings();
		const { result } = await openSettings();
		await act(() => result.current.handleUpdateUserSettingForPage('focusRecords', 'showFocusNotes', false));
		await waitFor(() => expect(result.current.focusRecordsPageSettings.showFocusNotes).toBe(false));
		await act(() => result.current.handleUpdateUserSettingForPage('completedTasks', 'maxDaysPerPage', 3));
		expect(saved.pages).toMatchObject({
			focusRecords: { showFocusNotes: false },
			completedTasks: { maxDaysPerPage: 3 },
		});
	});

	it('goes back to the old value when saving fails', async () => {
		serveSettings();
		const { result } = await openSettings();
		failSaving();
		await act(() => result.current.handleUpdateUserSettingForPage('completedTasks', 'maxDaysPerPage', 3));
		await waitFor(() => expect(result.current.completedTasksPageSettings.maxDaysPerPage).toBe(7));
	});

	// The server replaces all the page settings (rings too) with what is sent
	it.fails("doesn't overwrite the other pages when the settings failed to load (known bug)", async () => {
		const sent: object[] = [];
		server.use(
			http.get(`${API_URL}/user-settings`, () => HttpResponse.json({ message: 'No' }, { status: 500 })),
			http.put(`${API_URL}/user-settings/edit`, async ({ request }) => {
				sent.push((await request.json()) as object);
				return HttpResponse.json({});
			})
		);
		const { result } = await openSettings();
		await act(() => result.current.handleUpdateUserSettingForPage('focusRecords', 'showFocusNotes', false));
		expect(sent.filter((body) => 'pages' in body)).toEqual([]);
	});
});

describe('rings', () => {
	it('changes one ring and keeps the other rings and pages', async () => {
		const saved = serveSettings(withRings(ringA, ringB));
		const { result } = await openSettings();
		vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-03-01T12:00:00Z') });
		await act(() => result.current.handleUpdateRingSetting('b', 'goalSeconds', 60));

		const changedRing = { ...ringB, goalSeconds: 60, updatedAt: '2026-03-01T12:00:00.000Z' };
		expect(saved.pages).toEqual(withRings(ringA, changedRing).pages);
		await waitFor(() => expect(result.current.focusHoursGoalPageSettings.rings).toEqual([ringA, changedRing]));
	});

	it('starts on the first active ring', async () => {
		serveSettings(withRings(ringOff, ringA, ringB));
		const { result } = await openSettings();
		expect(result.current.focusHoursGoalPageSettings.currentRing).toEqual(ringA);
		expect(result.current.focusHoursGoalPageSettings.activeRings).toEqual([ringA, ringB]);
	});

	it('remembers the selected ring the next time the app opens', async () => {
		serveSettings(withRings(ringA, ringB));
		const { result, unmount } = await openSettings();
		act(() => result.current.handleSetSelectedRing('b'));
		expect(result.current.focusHoursGoalPageSettings.currentRing).toEqual(ringB);

		unmount();
		const { result: reopened } = await openSettings();
		expect(reopened.current.focusHoursGoalPageSettings.currentRing).toEqual(ringB);
	});

	it('shows the rings from last time while loading, then the saved ones', async () => {
		localStorage.setItem(CACHE_KEY, JSON.stringify({ rings: [ringA], selectedRingId: 'a' }));
		const renamed = { ...ringA, name: 'New name' };
		server.use(
			http.get(`${API_URL}/user-settings`, async () => {
				await delay(50);
				return HttpResponse.json(makeUserSettings(withRings(renamed)));
			})
		);
		const { result } = renderHookWithApp(() => useUserSettingsContext());
		expect(result.current.isLoadingGetUserSettings).toBe(true);
		expect(result.current.focusHoursGoalPageSettings.currentRing).toEqual(ringA);

		await waitFor(() => expect(result.current.focusHoursGoalPageSettings.currentRing).toEqual(renamed));
		expect(JSON.parse(localStorage.getItem(CACHE_KEY) as string).rings).toEqual([renamed]);
	});

	it.each(['{not json', '{}', '{"rings":null}'])(
		'works when the rings from last time are damaged: %s',
		async (value) => {
			vi.spyOn(console, 'error').mockImplementation(() => undefined);
			localStorage.setItem(CACHE_KEY, value);
			serveSettings(withRings(ringA));
			const { result } = await openSettings();
			expect(result.current.focusHoursGoalPageSettings.currentRing).toEqual(ringA);
		}
	);

	it("doesn't remember a ring change that failed to save", async () => {
		serveSettings(withRings(ringA));
		const { result } = await openSettings();
		failSaving();
		await act(() => result.current.handleUpdateRingSetting('a', 'goalSeconds', 60));
		await waitFor(() => expect(JSON.parse(localStorage.getItem(CACHE_KEY) as string).rings).toEqual([ringA]));
		expect(result.current.focusHoursGoalPageSettings.currentRing.goalSeconds).toBe(3600);
	});
});
