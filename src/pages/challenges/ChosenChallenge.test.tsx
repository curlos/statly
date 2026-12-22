import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import { renderWithApp } from '../../test-utils/render';
import type { Challenge } from '../../types/api';
import ChosenChallenge from './ChosenChallenge';

// Adds the part of the route this page reads, like /challenges/focus
vi.mock('vike-react/usePageContext', async () => {
	const { useTestPageContext } = await import('../../test-utils/testUrl');
	return {
		usePageContext: () => {
			const context = useTestPageContext() as { urlPathname: string };
			return { ...context, routeParams: { type: context.urlPathname.split('/')[2] } };
		},
	};
});

const show = (url: string, completedDate: string | null = 'January 5, 2026') => {
	const chosenChallenge = { name: 'Focus 100h', type: url.split(/[/?]/)[2], completedDate } as unknown as Challenge;
	renderWithApp(
		<ChosenChallenge chosenChallenge={chosenChallenge} maxHeight="1px" chosenChallengeRef={createRef()} />,
		{
			url,
		}
	);
};
const getLink = () => {
	const url = new URL(screen.getByRole('link').getAttribute('href') as string, 'http://localhost');
	return [url.pathname, Object.fromEntries(url.searchParams)];
};

describe('ChosenChallenge', () => {
	beforeEach(() => {
		server.use(
			http.get(`${API_URL}/stats/overview`, () =>
				HttpResponse.json({
					firstFocusRecordDate: 'March 1, 2021',
					firstCompletedTaskDate: 'April 2, 2020',
				})
			)
		);
	});

	it.each([
		['/challenges/focus', '/focus-records', 'Mar 1, 2021'],
		['/challenges/tasks', '/completed-tasks', 'Apr 2, 2020'],
	])('links %s to everything from the first day until it was completed', async (url, page, start) => {
		show(url);
		await waitFor(() => expect(getLink()).toEqual([page, { 'start-date': start, 'end-date': 'Jan 5, 2026' }]));
	});

	it('starts at the date being filtered on, and keeps the other filters', () => {
		show('/challenges/focus?start-date=Jun+1,+2025&end-date=Jan+31,+2026&search=gym');
		expect(getLink()).toEqual([
			'/focus-records',
			{ search: 'gym', 'start-date': 'Jun 1, 2025', 'end-date': 'Jan 5, 2026' },
		]);
	});

	it('has no date for a challenge that is not completed', () => {
		show('/challenges/focus', null);
		expect(screen.getByText('N/A')).toBeTruthy();
		expect(screen.queryByRole('link')).toBeNull();
	});
});
