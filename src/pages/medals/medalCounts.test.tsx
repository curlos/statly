import { screen } from '@testing-library/react';
import { createRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithApp } from '../../test-utils/render';
import type { FocusMedalsResponse, MedalWithName } from '../../types/api';
import ChosenMedal from './ChosenMedal';
import MedalList from './MedalList/MedalList';

// Adds the part of the route these pages read, like /medals/focus/daily
vi.mock('vike-react/usePageContext', async () => {
	const { useTestPageContext } = await import('../../test-utils/testUrl');
	return {
		usePageContext: () => {
			const context = useTestPageContext() as { urlPathname: string };
			return { ...context, routeParams: { type: context.urlPathname.split('/')[2] } };
		},
	};
});

describe('MedalList', () => {
	beforeEach(() => {
		vi.spyOn(console, 'log').mockImplementation(() => undefined);
	});

	it('counts how often each medal was earned, with earned medals first, and picks the first earned one', () => {
		const setChosenMedal = vi.fn();
		const medalsData = {
			'Focus 6h': { type: 'focus', intervalsEarned: [] },
			'Focus 3h': { type: 'focus', intervalsEarned: ['January 5, 2026'] },
			'Focus 1h': { type: 'focus', intervalsEarned: ['January 5, 2026', 'January 6, 2026'] },
		} as unknown as FocusMedalsResponse;
		renderWithApp(
			<MedalList
				maxHeight="100px"
				chosenMedal={null}
				setChosenMedal={setChosenMedal}
				setShowChosenMedalModal={vi.fn()}
				medalsData={medalsData}
				isLoading={false}
				type="focus"
				interval="daily"
			/>
		);
		expect(screen.getAllByRole('radio').map((medal) => medal.getAttribute('aria-label'))).toEqual([
			'Focus 3h daily, earned 1 time',
			'Focus 1h daily, earned 2 times',
			'Focus 6h daily, earned 0 times',
		]);
		expect(setChosenMedal).toHaveBeenCalledWith(expect.objectContaining({ name: 'Focus 3h' }));
	});
});

describe('ChosenMedal', () => {
	const show = (interval: string, intervalsEarned: string[], url = '/medals/focus/daily') => {
		const type = url.split('/')[2];
		const chosenMedal = { name: 'Focus 1h', type, interval, intervalsEarned } as unknown as MedalWithName;
		renderWithApp(<ChosenMedal chosenMedal={chosenMedal} maxHeight={100} chosenMedalRef={createRef()} />, { url });
	};
	const getLinks = () => screen.getAllByRole('link', { name: /^View/ });
	const getLink = () => {
		const url = new URL(getLinks()[0].getAttribute('href') as string, 'http://localhost');
		return [url.pathname, Object.fromEntries(url.searchParams)];
	};

	it.each([
		['daily', ['December 31, 2025', 'January 10, 2026', 'January 2, 2026'], [1, 2, 0]],
		[
			'weekly',
			['Dec 22, 2025 - Dec 28, 2025', 'Jan 5, 2026 - Jan 11, 2026', 'Dec 29, 2025 - Jan 4, 2026'],
			[1, 2, 0],
		],
		['monthly', ['December 2025', 'February 2026', 'January 2026'], [1, 2, 0]],
		['yearly', ['2024', '2026', '2025'], [1, 2, 0]],
	])('lists %s dates with the newest first', (interval, earned, order) => {
		show(interval, earned);
		expect(getLinks().map((link) => link.textContent)).toEqual(order.map((index) => earned[index]));
		expect(screen.getByText('Times Earned:').parentElement?.textContent).toBe('Times Earned: 3');
	});

	it.each([
		['daily', 'January 5, 2026', 'Jan 5, 2026', 'Jan 5, 2026'],
		['weekly', 'Dec 29, 2025 - Jan 4, 2026', 'Dec 29, 2025', 'Jan 4, 2026'],
		['monthly', 'February 2024', 'Feb 1, 2024', 'Feb 29, 2024'],
		['yearly', '2025', 'Jan 1, 2025', 'Dec 31, 2025'],
	])('links a %s medal to the records of that time', (interval, earned, start, end) => {
		show(interval, [earned]);
		expect(getLink()).toEqual(['/focus-records', { 'start-date': start, 'end-date': end }]);
	});

	it('links to completed tasks, keeping the other filters but not the old dates', () => {
		show(
			'daily',
			['January 5, 2026'],
			'/medals/tasks/daily?search=gym&start-date=Jan+1,+2020&end-date=Jan+2,+2020&year-agnostic=true'
		);
		expect(getLink()).toEqual([
			'/completed-tasks',
			{ search: 'gym', 'start-date': 'Jan 5, 2026', 'end-date': 'Jan 5, 2026' },
		]);
	});
});
