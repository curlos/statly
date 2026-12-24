import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ComponentProps } from 'react';
import { describe, expect, it } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import { makeTask, makeUserSettings } from '../../test-utils/fixtures';
import { renderWithApp } from '../../test-utils/render';
import CompletedTaskList from './CompletedTaskList';

const renderList = (props: Partial<ComponentProps<typeof CompletedTaskList>> = {}) =>
	renderWithApp(
		<CompletedTaskList
			isFetching={false}
			daysWithCompletedTasks={[]}
			ancestorTasksById={{}}
			sortByOptions={['Newest', 'Oldest']}
			showFilterSidebar={false}
			setShowFilterSidebar={() => undefined}
			{...props}
		/>,
		{ url: '/completed-tasks' }
	);

const DAYS = [
	{
		dateStr: 'January 07, 2026',
		completedTasksForDay: [makeTask({ id: 'a', title: 'Dishes' }), makeTask({ id: 'b', title: 'Laundry' })],
	},
	{ dateStr: 'January 05, 2026', completedTasksForDay: [makeTask({ id: 'c', title: 'Taxes' })] },
];

describe('CompletedTaskList', () => {
	it('shows each day with its number of tasks, in the given order', async () => {
		renderList({ daysWithCompletedTasks: DAYS });
		const days = await screen.findAllByRole('heading', { level: 2 });
		expect(days.map((day) => day.textContent)).toEqual(['January 7, 2026 (2)', 'January 5, 2026 (1)']);
		expect(screen.queryByText('No Completed Tasks')).toBeNull();
	});

	it('shows neither old days nor the empty message while loading', () => {
		renderList({ daysWithCompletedTasks: DAYS, isFetching: true });
		expect(screen.queryAllByRole('article')).toEqual([]);
		expect(screen.queryByText('No Completed Tasks')).toBeNull();
	});

	it.each([
		[false, /Add TickTick Cookie & Sync/],
		[true, /Sync Now/],
	])('says when there is nothing, and offers to sync (cookie set: %s)', async (tickTickCookieSet, name) => {
		server.use(
			http.get(`${API_URL}/user-settings`, () => HttpResponse.json(makeUserSettings({ tickTickCookieSet })))
		);
		renderList();
		expect(screen.getByText('No Completed Tasks')).toBeTruthy();
		await screen.findByRole('button', { name });
	});
});
