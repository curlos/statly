import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithApp } from '../../test-utils/render';
import { getTestParams } from '../../test-utils/testUrl';
import SortBySection from './SortBySection';

const renderAt = (url: string) =>
	renderWithApp(<SortBySection sortByOptions={['Newest', 'Oldest', 'Longest']} />, { url });
const option = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name });

describe('SortBySection', () => {
	it.each([
		['/focus-records', 'Newest'],
		['/focus-records?sort-by=Oldest', 'Oldest'],
	])('at %s, %s is chosen', (url, chosen) => {
		renderAt(url);
		const checked = screen.getAllByRole<HTMLInputElement>('radio').filter((radio) => radio.checked);
		expect(checked).toEqual([option(chosen)]);
	});

	it('changes the order right away on a click, from page 1', () => {
		renderAt('/focus-records?search=a&page=3');
		fireEvent.mouseDown(option('Oldest'));
		fireEvent.click(option('Oldest'));
		expect(getTestParams()).toEqual({ search: 'a', 'sort-by': 'Oldest' });
		expect(option('Oldest').checked).toBe(true);
	});

	it('leaves the URL clean for the default order', () => {
		renderAt('/focus-records?search=a&sort-by=Oldest&page=3');
		fireEvent.click(option('Newest'));
		expect(getTestParams()).toEqual({ search: 'a' });
	});

	it('waits for the user to stop pressing arrow keys', () => {
		renderAt('/focus-records');
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		fireEvent.keyDown(option('Newest'), { key: 'ArrowDown' });
		fireEvent.click(option('Oldest'));
		fireEvent.keyDown(option('Newest'), { key: 'ArrowDown' });
		fireEvent.click(option('Longest'));
		expect(getTestParams()).toEqual({});
		act(() => void vi.advanceTimersByTime(500));
		expect(getTestParams()).toEqual({ 'sort-by': 'Longest' });
	});
});
