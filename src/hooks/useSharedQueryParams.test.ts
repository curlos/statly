import { describe, expect, it } from 'vitest';
import { renderHookWithApp } from '../test-utils/render';
import { useSharedQueryParams } from './useSharedQueryParams';

const read = (url: string) => renderHookWithApp(() => useSharedQueryParams(), { url }).result.current;

// Which request each filter turns into is tested with the pages' queries, like useFocusRecordsQuery.test.tsx
describe('useSharedQueryParams', () => {
	it('starts on page 1, newest first, in the time zone of the browser', () => {
		const { urlValues, queryParams } = read('/focus-records');
		expect(urlValues).toMatchObject({ currentPageFromUrl: 1, sortBy: 'Newest', searchTextFromUrl: '' });
		expect(queryParams).toMatchObject({ timezone: 'America/New_York', 'sort-by': 'Newest', search: '' });
	});

	it('gives the page the filters to show', () => {
		const url = '/focus-records?page=3&sort-by=Oldest&search=tea&projects=p1,p2&start-date=Jan+5%2C+2026';
		expect(read(url).urlValues).toMatchObject({
			currentPageFromUrl: '3',
			sortBy: 'Oldest',
			searchTextFromUrl: 'tea',
			projectsFromUrl: 'p1,p2',
			startDateFromUrl: 'Jan 5, 2026',
			endDateFromUrl: '',
		});
	});

	it.each([
		['/medals?year-agnostic=true', true],
		['/medals?year-agnostic=false', false],
		['/medals', ''],
	])('reads the year-agnostic switch from %s', (url, expected) => {
		expect(read(url).queryParams['year-agnostic']).toBe(expected);
	});
});
