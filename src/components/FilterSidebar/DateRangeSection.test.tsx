import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithApp } from '../../test-utils/render';
import { getTestParams, getTestUrl, setTestUrl } from '../../test-utils/testUrl';
import DateRangeSection from './DateRangeSection';

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const choose = (interval: string) => {
	click(/^Select option/);
	fireEvent.click(screen.getByRole('option', { name: interval }));
};
const chosen = () => screen.getByRole('button', { name: /^Select option/ }).textContent;
const range = (start: string, end: string, interval: string) => ({
	'start-date': start,
	'end-date': end,
	'date-interval': interval,
});
const renderAt = (url: string) => renderWithApp(<DateRangeSection />, { url });
const FEB_WEEK = '/focus-records?start-date=Feb+2%2C+2026&end-date=Feb+8%2C+2026&date-interval=Week';

describe('DateRangeSection', () => {
	// A Wednesday
	beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 7, 12) }));

	it.each([
		['Day', 'Jan 7, 2026', 'Jan 7, 2026'],
		['Week', 'Jan 5, 2026', 'Jan 11, 2026'],
		['Month', 'Jan 1, 2026', 'Jan 31, 2026'],
		['Year', 'Jan 1, 2026', 'Dec 31, 2026'],
		['Custom', 'Jan 7, 2026', 'Jan 7, 2026'],
	])('choosing %s filters by the current one, from page 1', (interval, start, end) => {
		renderAt('/focus-records?search=a&page=3');
		choose(interval);
		expect(getTestParams()).toEqual({ search: 'a', ...range(start, end, interval) });
	});

	it('choosing All removes the dates', () => {
		renderAt(`${FEB_WEEK}&search=a&year-agnostic=true`);
		choose('All');
		expect(getTestParams()).toEqual({ search: 'a' });
	});

	it('starts from the range in the URL, and the arrows move it', () => {
		renderAt(FEB_WEEK);
		expect(chosen()).toContain('Week');
		click('Next week');
		expect(getTestParams()).toEqual(range('Feb 9, 2026', 'Feb 15, 2026', 'Week'));
		click('Previous week');
		click('Previous week');
		expect(getTestParams()).toEqual(range('Jan 26, 2026', 'Feb 1, 2026', 'Week'));
	});

	it.each([
		['Day', 'Jan 6, 2026', 'Jan 6, 2026'],
		['Month', 'Dec 1, 2025', 'Dec 31, 2025'],
		['Year', 'Jan 1, 2025', 'Dec 31, 2025'],
	])('the back arrow goes to the previous %s', (interval, start, end) => {
		renderAt('/focus-records');
		choose(interval);
		click(`Previous ${interval.toLowerCase()}`);
		expect(getTestParams()).toEqual(range(start, end, interval));
	});

	it('switching to Custom keeps the range on screen, and each end can then be changed', () => {
		renderAt(FEB_WEEK);
		choose('Custom');
		expect(getTestParams()).toEqual(range('Feb 2, 2026', 'Feb 8, 2026', 'Custom'));

		click('End date: February 8, 2026');
		click('February 20, 2026');
		click('Ok');
		expect(getTestParams()).toEqual(range('Feb 2, 2026', 'Feb 20, 2026', 'Custom'));
	});

	it('Year-Agnostic goes on and off, from page 1', () => {
		renderAt(FEB_WEEK);
		const goToPage3 = () => act(() => setTestUrl(`${getTestUrl()}&page=3`));
		const box = () => screen.getByRole<HTMLInputElement>('checkbox', { name: 'Year-Agnostic' });
		goToPage3();
		fireEvent.click(box());
		expect(getTestParams()['year-agnostic']).toBe('true');
		expect(getTestParams()).not.toHaveProperty('page');
		expect(box().checked).toBe(true);
		goToPage3();
		fireEvent.click(box());
		expect(getTestParams()).not.toHaveProperty('year-agnostic');
		expect(getTestParams()).not.toHaveProperty('page');
	});

	it.each(['Year', 'All'])('Year-Agnostic is turned off and hidden for %s', (interval) => {
		renderAt(`${FEB_WEEK}&year-agnostic=true`);
		choose(interval);
		expect(getTestParams()).not.toHaveProperty('year-agnostic');
		expect(screen.queryByRole('checkbox', { name: 'Year-Agnostic' })).toBeNull();
	});

	it.fails('opening the filters keeps the user on the same page (known bug)', () => {
		renderAt(`${FEB_WEEK}&page=3`);
		expect(getTestParams().page).toBe('3');
	});
});
