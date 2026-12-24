import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithApp } from '../../test-utils/render';
import { getTestParams } from '../../test-utils/testUrl';
import GeneralFocusRecordsFilters from './GeneralFocusRecordsFilters';

const box = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name });
const renderAt = (url: string) => renderWithApp(<GeneralFocusRecordsFilters />, { url });

// Also covers CheckboxMultiSelectForUrl, the checkbox all these lists share
describe('GeneralFocusRecordsFilters', () => {
	it.each([
		['With Notes', 'with-notes'],
		['Without Notes', 'without-notes'],
		['Pomodoro Mode', 'pomodoro-mode'],
		['Stopwatch Mode', 'stopwatch-mode'],
		['Crosses Midnight', 'crosses-midnight'],
	])('%s filters the records, from page 1', (name, id) => {
		renderAt('/focus-records?search=a&page=3');
		fireEvent.click(box(name));
		expect(getTestParams()).toEqual({ search: 'a', general: id });
		expect(box(name).checked).toBe(true);
	});

	it('allows several at once, and removes them one by one', () => {
		renderAt('/focus-records');
		fireEvent.click(box('With Notes'));
		fireEvent.click(box('Crosses Midnight'));
		expect(getTestParams()).toEqual({ general: 'with-notes,crosses-midnight' });
		fireEvent.click(box('With Notes'));
		expect(getTestParams()).toEqual({ general: 'crosses-midnight' });
		fireEvent.click(box('Crosses Midnight'));
		expect(getTestParams()).toEqual({});
	});

	it('ticks the ones in the URL', () => {
		renderAt('/focus-records?general=with-notes,pomodoro-mode');
		const checked = screen.getAllByRole<HTMLInputElement>('checkbox').filter((input) => input.checked);
		expect(checked).toEqual([box('With Notes'), box('Pomodoro Mode')]);
	});
});
