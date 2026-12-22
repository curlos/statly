import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithApp } from '../../test-utils/render';
import { getTestParams, getTestUrl, setTestUrl } from '../../test-utils/testUrl';
import SearchSection from './SearchSection';

const box = () => screen.getByRole<HTMLInputElement>('searchbox', { name: 'Search' });
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const option = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name });
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('SearchSection', () => {
	beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));

	it('searches a second after the user stops typing, from page 1 and in the default order', () => {
		renderWithApp(<SearchSection />, { url: '/focus-records?projects=p1&sort-by=Oldest&page=3' });
		type('te');
		wait(900);
		type('tea');
		wait(900);
		expect(getTestParams()).not.toHaveProperty('search');
		wait(100);
		expect(getTestParams()).toEqual({ projects: 'p1', search: 'tea' });
	});

	it('shows the search in the URL, and leaves the URL alone until the user types', () => {
		const url = '/focus-records?search=tea&page=3';
		renderWithApp(<SearchSection />, { url });
		expect(box().value).toBe('tea');
		wait(2000);
		expect(getTestUrl()).toBe(url);
	});

	it('removes the search when the box is emptied', () => {
		renderWithApp(<SearchSection />, { url: '/focus-records?search=tea' });
		type('');
		wait(1000);
		expect(getTestUrl()).toBe('/focus-records');
	});

	it('empties the box when the search is removed elsewhere', () => {
		renderWithApp(<SearchSection />, { url: '/focus-records?search=tea' });
		act(() => setTestUrl('/focus-records'));
		expect(box().value).toBe('');
	});

	it.each([
		['Match case', 'search-case-sensitive'],
		['Whole word', 'search-whole-word'],
		['Match all terms', 'search-match-all'],
		['Regex (advanced)', 'search-regex'],
	])('turns "%s" on and off, going back to page 1', (name, param) => {
		renderWithApp(<SearchSection />, { url: '/focus-records?search=tea&page=3' });
		fireEvent.click(option(name));
		expect(getTestParams()).toEqual({ search: 'tea', [param]: 'true' });
		expect(option(name).checked).toBe(true);
		fireEvent.click(option(name));
		expect(getTestParams()).toEqual({ search: 'tea' });
		expect(option(name).checked).toBe(false);
	});

	it.fails('keeps an option ticked right after typing (known bug)', () => {
		renderWithApp(<SearchSection />, { url: '/focus-records' });
		type('tea');
		wait(500);
		fireEvent.click(option('Whole word'));
		wait(1000);
		expect(getTestParams()).toEqual({ search: 'tea', 'search-whole-word': 'true' });
	});

	it.fails('keeps the page and order when the user goes back to an earlier search (known bug)', () => {
		renderWithApp(<SearchSection />, { url: '/focus-records?search=coffee' });
		const earlier = '/focus-records?search=tea&sort-by=Oldest&page=3';
		act(() => setTestUrl(earlier));
		wait(1000);
		expect(getTestUrl()).toBe(earlier);
	});
});
