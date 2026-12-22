import { fireEvent, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import { renderWithApp } from '../../test-utils/render';
import { getTestParams } from '../../test-utils/testUrl';
import FilterSidebar from './FilterSidebar';

const DATES = 'start-date=Jan+5%2C+2026&end-date=Jan+11%2C+2026&date-interval=Week';
const setIsOpen = vi.fn();
const renderAt = (url: string) =>
	renderWithApp(<FilterSidebar isForModal page="medals" setIsOpen={setIsOpen} />, { url });
const clearAll = () => fireEvent.click(screen.getByRole('button', { name: 'Clear All' }));

describe('FilterSidebar', () => {
	beforeEach(() => {
		setIsOpen.mockClear();
		server.use(http.get(`${API_URL}/stats/source-counts`, () => HttpResponse.json({})));
		vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 7, 12) });
	});

	it('Clear All removes every filter but nothing else', () => {
		renderAt(
			`/medals?type=focus&${DATES}&search=a&search-regex=true&projects=p1&projects-todoist=t1&categories=c1` +
				'&emotions=joy&focus-apps=TickTick&to-do-list-apps=Todoist&general=with-notes&year-agnostic=true' +
				'&task-id=task-1&sort-by=Oldest&interval-start-date=Jan+5%2C+2026&interval-end-date=Jan+6%2C+2026'
		);
		clearAll();
		expect(getTestParams()).toEqual({ type: 'focus' });
	});

	it('offers Clear All only when something is filtered', () => {
		renderAt('/medals?type=focus');
		expect(screen.queryByRole('button', { name: 'Clear All' })).toBeNull();
	});

	it.each(['button', 'Escape'])('closes with the %s', (how) => {
		renderAt('/medals');
		if (how === 'button') fireEvent.click(screen.getByRole('button', { name: 'Close filter panel' }));
		else fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
		expect(setIsOpen).toHaveBeenCalledWith(false);
	});

	it.fails('Clear All goes back to page 1, like removing a single filter does (known bug)', () => {
		renderAt('/focus-records?search=a&page=3');
		clearAll();
		expect(getTestParams()).toEqual({});
	});

	it.fails('Clear All also sets the date range picker back to All (known bug)', () => {
		renderAt(`/medals?${DATES}`);
		clearAll();
		screen.getByRole('button', { name: 'Select option, currently: All' });
	});
});
