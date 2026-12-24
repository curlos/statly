import { describe, expect, it } from 'vitest';
import { isFirstTimeTickTickSync, type SyncMetadata } from './syncHelpers';

const metadata = (lastSyncTimes: Record<string, string>) =>
	Object.fromEntries(
		Object.entries(lastSyncTimes).map(([syncType, lastSyncTime]) => [
			syncType,
			{ _id: syncType, userId: 'user-1', syncType, lastSyncTime, __v: 0 },
		])
	) as SyncMetadata;

const TIME = '2026-01-05T15:00:00.000Z';
const ALL = {
	tickTickTasks: TIME,
	tickTickProjects: TIME,
	tickTickProjectGroups: TIME,
	tickTickFocusRecords: TIME,
};

describe('isFirstTimeTickTickSync', () => {
	it('is not the first sync when all four parts have synced', () => {
		expect(isFirstTimeTickTickSync(metadata(ALL))).toBe(false);
	});

	it.each(Object.keys(ALL))('is the first sync when %s is missing or never finished', (syncType) => {
		const rest = Object.fromEntries(Object.entries(ALL).filter(([key]) => key !== syncType));
		expect(isFirstTimeTickTickSync(metadata(rest))).toBe(true);
		expect(isFirstTimeTickTickSync(metadata({ ...ALL, [syncType]: '' }))).toBe(true);
	});

	it('is the first sync for a new user', () => {
		expect(isFirstTimeTickTickSync({})).toBe(true);
	});

	it('does not guess when the sync details could not be loaded', () => {
		expect(isFirstTimeTickTickSync(undefined)).toBe(false);
	});
});
