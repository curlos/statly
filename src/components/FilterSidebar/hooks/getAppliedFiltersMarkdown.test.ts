import { describe, expect, it } from 'vitest';
import { makeProject } from '../../../test-utils/fixtures';
import { getAppliedFiltersMarkdown } from './getAppliedFiltersMarkdown';

const projectsById = {
	p1: makeProject({ id: 'p1', name: 'Work' }),
	p2: makeProject({ id: 'p2', name: 'Home' }),
};
const task = { id: 't1', title: 'Website', parentId: null, ancestorIds: ['t1'], projectId: 'p1' };

const getFilters = (params: Parameters<typeof getAppliedFiltersMarkdown>[0]) =>
	getAppliedFiltersMarkdown(params)
		.replace('### Applied Filters', '')
		.trim()
		.split('\n')
		.map((line) => line.trim());

describe('getAppliedFiltersMarkdown', () => {
	it('starts with a heading', () => {
		expect(getAppliedFiltersMarkdown({})).toBe('### Applied Filters\n\nNone\n\n');
	});

	it.each([
		['the default sort', { sortBy: 'Newest' }],
		['half a date range', { startDateFromUrl: 'Jan 1, 2026', intervalEndDateFromUrl: 'Jan 2, 2026' }],
		['crossing midnight turned off', { crossesMidnight: false }],
	])('ignores %s', (_name, params) => {
		expect(getFilters(params)).toEqual(['None']);
	});

	it('lists every filter on its own line', () => {
		expect(
			getFilters({
				sortBy: 'Oldest',
				searchTextFromUrl: 'gym',
				taskIdFromUrl: 't1',
				ancestorTasksById: { t1: task },
				startDateFromUrl: 'Jan 1, 2026',
				endDateFromUrl: 'Jan 31, 2026',
				intervalStartDateFromUrl: 'Jan 5, 2026',
				intervalEndDateFromUrl: 'Jan 11, 2026',
				toDoListAppsFromUrl: 'TickTick,Todoist',
				focusAppsFromUrl: 'Forest,Tide',
				crossesMidnight: true,
				projectsFromUrl: 'p1,p2',
				projectsTodoistFromUrl: 'p2',
				categoriesFromUrl: 'p1',
				projectsById,
			})
		).toEqual([
			'**Sort By:** Oldest',
			'**Search Text:** gym',
			'**Task:** Website',
			'**Date Range:** Jan 1, 2026 - Jan 31, 2026',
			'**Interval Date Range:** Jan 5, 2026 - Jan 11, 2026',
			'**To-Do List Apps:** TickTick, Todoist',
			'**Focus Apps:** Forest, Tide',
			'**Crosses Midnight:** True',
			'**Projects (TickTick):** Work, Home',
			'**Projects (Todoist):** Home',
			'**Categories (Session App):** Work',
		]);
	});

	it('shows the id of a task or project it does not know', () => {
		expect(getFilters({ taskIdFromUrl: 't9', projectsFromUrl: 'p1,p9', projectsById })).toEqual([
			'**Task:** t9',
			'**Projects (TickTick):** Work, p9',
		]);
	});
});
