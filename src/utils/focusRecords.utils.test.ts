import { describe, expect, it } from 'vitest';
import { makeFocusRecord, makeProject, makeTask } from '../test-utils/fixtures';
import type { FocusRecord } from '../types/models';
import { getRequiredSecondsForGoal, serializeFocusRecordToMarkdown } from './focusRecords.utils';

const projectsById = { 'project-1': makeProject({ name: 'Work' }) };
const lines = (record: FocusRecord, ...rest: [boolean?, Parameters<typeof serializeFocusRecordToMarkdown>[2]?]) =>
	serializeFocusRecordToMarkdown(record, rest[0] ?? false, rest[1], projectsById)
		// Newer versions of Node put a narrow space before AM and PM
		.replace(/\u202f/g, ' ')
		.split('\n');

describe('serializeFocusRecordToMarkdown', () => {
	it('shows the date, times, tasks, note and completed tasks', () => {
		const record = makeFocusRecord({
			note: '  Went well \n',
			completedTasks: [makeTask({ title: 'Pie chart' })] as FocusRecord['completedTasks'],
		});
		expect(lines(record)).toEqual([
			'### 📅 January 5, 2026 - 10:00 AM - 11:00 AM (1h)',
			'📝 Task 1 - (Work): 10:00 AM - 11:00 AM',
			'Went well',
			'',
			'###### ✅ Completed Tasks',
			'- [x] Pie chart',
		]);
	});

	it('shows both dates when the record crosses midnight', () => {
		const record = makeFocusRecord({
			startTime: '2026-01-01T04:30:00.000Z',
			endTime: '2026-01-01T05:30:00.000Z',
			tasks: [],
		});
		expect(lines(record)).toEqual(['### 📅 December 31, 2025 - January 1, 2026 - 11:30 PM - 12:30 AM (1h)']);
	});

	it('shows the tasks above a subtask', () => {
		const ancestorTasksById = {
			'task-1': makeTask({ title: 'Pie chart', ancestorIds: ['task-1', 'stats', 'gone'] }),
			stats: makeTask({ id: 'stats', title: 'Stats' }),
		};
		expect(lines(makeFocusRecord(), false, ancestorTasksById)[1]).toBe(
			'📝 **Pie chart** > Stats > gone - (Work): 10:00 AM - 11:00 AM'
		);
	});

	it('shows the app instead of the project for apps without projects', () => {
		const record = makeFocusRecord({ source: 'FocusRecordForest' as FocusRecord['source'] });
		expect(lines(record)[1]).toBe('📝 Task 1 - (Forest App): 10:00 AM - 11:00 AM');
	});

	it('shows emotions with rounded percentages, or none', () => {
		const emotions = [
			{ emotion: 'joy', score: 0.876 },
			{ emotion: 'awe', score: 0.1 },
		] as FocusRecord['emotions'];
		const withEmotions = lines(makeFocusRecord({ emotions, tasks: [] }), true);
		expect(withEmotions).toContain('- 🟡 JOY - 88%');
		expect(withEmotions.some((line) => line.endsWith('AWE - 10%'))).toBe(true);
		expect(lines(makeFocusRecord({ tasks: [] }), true)).toContain('- ⚫ NONE');
	});

	it('can leave out emotions', () => {
		const emotions = [{ emotion: 'joy', score: 1 }] as FocusRecord['emotions'];
		expect(lines(makeFocusRecord({ emotions }), false).join()).not.toContain('Emotions');
	});
});

describe('getRequiredSecondsForGoal', () => {
	it.each([
		['6h', 21600, 21300],
		['1h', 3600, 3300],
		['31m', 1860, 1560],
		['30m', 1800, 1800],
		['25m', 1500, 1500],
	])('allows 5 minutes less only for goals over 30 minutes: %s', (_name, goal, required) => {
		expect(getRequiredSecondsForGoal(goal)).toBe(required);
	});
});
