import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import { renderWithApp } from '../../test-utils/render';
import { getTestParams } from '../../test-utils/testUrl';
import AppliedFilterItemList from './AppliedFilterItemList';

const PREFIX = 'Remove filter for ';
const shown = () =>
	screen.queryAllByRole('button').map((button) => button.getAttribute('aria-label')?.replace(PREFIX, ''));

describe('AppliedFilterItemList', () => {
	it.each([
		['sort-by=Oldest', 'Sort By: Oldest'],
		['search=tea', 'Search Text: tea'],
		['search=tea&search-case-sensitive=true&search-whole-word=true', 'Search Text: tea (Match case, Whole word)'],
		['task-id=task-1', 'Task: Write book'],
		[
			'start-date=Jan+5%2C+2026&end-date=Jan+11%2C+2026&date-interval=Week',
			'Date Range: Jan 5, 2026 - Jan 11, 2026',
		],
		[
			'interval-start-date=Jan+5%2C+2026&interval-end-date=Jan+6%2C+2026',
			'Interval Date Range: Jan 5, 2026 - Jan 6, 2026',
		],
		['projects=project-1,unknown', 'Projects (TickTick): Project 1, unknown'],
		['projects-todoist=project-1', 'Projects (Todoist): Project 1'],
		['categories=project-1', 'Categories (Session App): Project 1'],
		['focus-apps=TickTick,session-app', 'Focus Apps: TickTick, Session'],
		['to-do-list-apps=TickTick,Todoist', 'To-Do List Apps: TickTick, Todoist'],
		['emotions=joy,fear', 'Emotions: JOY, FEAR'],
		['general=with-notes,crosses-midnight', 'General: With Notes, Crosses Midnight'],
		['year-agnostic=true', 'Year-Agnostic: True'],
	])('shows ?%s, and removing it only keeps what is not that filter', async (query, text) => {
		server.use(
			http.get(`${API_URL}/focus-records`, () =>
				HttpResponse.json({ data: [], ancestorTasksById: { 'task-1': { id: 'task-1', title: 'Write book' } } })
			)
		);
		renderWithApp(<AppliedFilterItemList />, { url: `/focus-records?other=1&page=3&${query}` });
		await waitFor(() => expect(shown()).toEqual([text]));
		fireEvent.click(screen.getByRole('button', { name: PREFIX + text }));
		expect(getTestParams()).toEqual({ other: '1' });
		await waitFor(() => expect(shown()).toEqual([]));
	});

	it('shows several filters, and removing one keeps the others', async () => {
		renderWithApp(<AppliedFilterItemList />, { url: '/medals?emotions=joy&projects=project-1&general=with-notes' });
		await waitFor(() => expect(shown()).toContain('Projects (TickTick): Project 1'));
		expect(shown()).toHaveLength(3);
		fireEvent.click(screen.getByRole('button', { name: `${PREFIX}Emotions: JOY` }));
		expect(getTestParams()).toEqual({ projects: 'project-1', general: 'with-notes' });
	});

	it('shows nothing for the default order and no filters', () => {
		renderWithApp(<AppliedFilterItemList />, { url: '/medals?sort-by=Newest&page=2' });
		expect(shown()).toEqual([]);
	});
});
