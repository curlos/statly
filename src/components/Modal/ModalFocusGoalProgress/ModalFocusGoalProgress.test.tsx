import { fireEvent, screen, within } from '@testing-library/react';
import { useState, type ComponentProps } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeRing } from '../../../test-utils/fixtures';
import { renderWithApp } from '../../../test-utils/render';
import type { Ring } from '../../../types/api';
import FocusStatsCard from './FocusStatsCard';
import ModalFocusGoalProgress from './ModalFocusGoalProgress';

const HOUR = 3600;
const setToday = (text: string) => vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${text}T12:00:00`) });
const ring = (fields = {}) => makeRing(fields) as unknown as Ring;

const openModal = (props: Partial<ComponentProps<typeof ModalFocusGoalProgress>> = {}) =>
	renderWithApp(<ModalFocusGoalProgress isOpen onClose={vi.fn()} mode="single" ring={ring()} {...props} />);
const hasDay = (label: string) => screen.queryAllByLabelText(label).length > 0;
const getMonth = () => screen.getByRole('button', { name: /switch to year view/ }).textContent;

describe('days goal met', () => {
	const DURATIONS = {
		'2025-12-31': HOUR,
		// 55 minutes counts for a 1 hour goal, a second less does not
		'2026-01-05': 3300,
		'2026-01-06': 3299,
		'2026-01-07': 1800,
		'2026-01-08': HOUR,
	};
	// January 7 is easier than usual and January 8 harder
	const CUSTOM_GOALS = { '2026-01-07': 1800, '2026-01-08': 2 * HOUR };

	const Card = ({
		interval,
		dates = [new Date()],
		range = [null, null],
		...props
	}: { interval: string; dates?: Date[]; range?: (Date | null)[] } & Partial<
		ComponentProps<typeof FocusStatsCard>
	>) => {
		const [selectedInterval, setSelectedInterval] = useState(interval);
		const [selectedDates, setSelectedDates] = useState(dates);
		return (
			<FocusStatsCard
				mode="single"
				selectedIntervalOptions={['Week', 'Month', 'Year', 'All', 'Custom']}
				dailyDurationsMap={DURATIONS}
				goalSeconds={HOUR}
				customDailyFocusGoal={CUSTOM_GOALS}
				setIsModalPickDateRangeOpen={vi.fn()}
				startDate={range[0]}
				endDate={range[1]}
				{...{ selectedInterval, setSelectedInterval, selectedDates, setSelectedDates }}
				{...props}
			/>
		);
	};
	const getStats = () => screen.getByLabelText(/out of \d+ days/).textContent;
	const choose = (interval: string) => {
		fireEvent.click(screen.getByRole('button', { name: /Select option/ }));
		fireEvent.click(screen.getByRole('option', { name: interval }));
	};

	// Saturday
	beforeEach(() => {
		setToday('2026-01-10');
	});

	it.each([
		// January 5 and 7 were met. Days after today don't count.
		['Week', '2/6 (33%)'],
		['Month', '2/10 (20%)'],
		['Year', '2/10 (20%)'],
		// From the first day with data, December 31, to today
		['All', '3/11 (27%)'],
	])('counts the days in a %s', (interval, expected) => {
		renderWithApp(<Card interval={interval} />);
		expect(getStats()).toBe(expected);
	});

	it('counts the days in a custom range', () => {
		renderWithApp(<Card interval="Custom" range={[new Date('2025-12-30T12:00'), new Date('2026-01-05T12:00')]} />);
		expect(getStats()).toBe('2/7 (29%)');
	});

	it('goes to the month before and after', () => {
		renderWithApp(<Card interval="Month" />);
		fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
		expect(screen.getByText('December 2025')).toBeTruthy();
		expect(getStats()).toBe('1/31 (3%)');
		fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
		fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
		expect(screen.getByText('February 2026')).toBeTruthy();
		expect(getStats()).toBe('0/0 (0%)');
	});

	it('counts days when every ring was met for combined goals', () => {
		renderWithApp(
			<Card
				interval="Month"
				mode="combined"
				combinedGoalMetMap={{ '2026-01-05': true, '2026-01-06': false, '2025-12-31': true }}
			/>
		);
		expect(getStats()).toBe('1/10 (10%)');
	});

	it('shows zero without any data', () => {
		renderWithApp(<Card interval="Month" dailyDurationsMap={{}} />);
		expect(getStats()).toBe('0/0 (0%)');
	});

	it.fails('shows Monday to Sunday when going from a 7-day custom range to a week (known bug)', () => {
		// Wednesday to Tuesday
		const range = [new Date('2025-12-31T12:00'), new Date('2026-01-06T12:00')];
		renderWithApp(<Card interval="Custom" range={range} />);
		choose('Week');
		expect(screen.getByText(/^\w+ \d+, \d+ - \w+ \d+, \d+$/).textContent).toBe('Dec 29, 2025 - Jan 4, 2026');
	});
});

describe('the focus goal window', () => {
	beforeEach(() => {
		setToday('2026-01-10');
	});

	it('shows the goal, the streaks and how much of each day was reached', () => {
		openModal({
			ring: ring({ name: 'Study', customDailyFocusGoal: { '2026-01-06': 2 * HOUR } }),
			streakData: {
				currentStreak: { days: 2, from: '2026-01-09', to: '2026-01-10' },
				longestStreak: { days: 12, from: '2025-12-01', to: '2025-12-12' },
				dailyDurationsMap: { '2026-01-05': 3300, '2026-01-06': 3 * HOUR },
			},
		});
		expect(screen.getByRole('heading', { name: 'Study - Focus 1h' })).toBeTruthy();
		const current = within(screen.getByRole('group', { name: 'Current Streak' }));
		expect(current.getByText('2 Days')).toBeTruthy();
		expect(current.getByText('Jan 9, 2026 - Jan 10, 2026')).toBeTruthy();
		expect(within(screen.getByRole('group', { name: 'Longest Streak' })).getByText('12 Days')).toBeTruthy();

		// 55 of 60 minutes is 91.67%
		expect(hasDay('January 5, 2026 - 55m / 1h - 91.67%')).toBe(true);
		expect(hasDay('January 6, 2026 - 3h / 2h - 150.00%, Custom Goal')).toBe(true);
		expect(hasDay('January 7, 2026 - 0m / 1h - 0.00%')).toBe(true);
	});

	it('marks days off, rest days and paused days', () => {
		openModal({
			ring: ring({
				// January 10 is a Saturday
				selectedDaysOfWeek: { ...makeRing().selectedDaysOfWeek, saturday: false },
				restDays: { '2026-01-06': true },
				inactivePeriods: [
					{ startDate: '2026-01-12', endDate: '2026-01-13' },
					{ startDate: '2026-01-30', endDate: null },
				],
			}),
		});
		const empty = '0m / 1h - 0.00%';
		expect(hasDay(`January 10, 2026 - ${empty}, Freebie Day`)).toBe(true);
		expect(hasDay(`January 6, 2026 - ${empty}, Rest Day`)).toBe(true);
		const isPaused = (day: number) => hasDay(`January ${day}, 2026 - ${empty}, Inactive Period`);
		expect([11, 12, 13, 14, 29, 30].filter(isPaused)).toEqual([12, 13, 30]);
	});

	it('shows each ring with its own goal in the combined window', () => {
		openModal({
			mode: 'combined',
			ring: undefined,
			combinedStreakData: { combinedStreaks: { currentStreak: { days: 4, from: null, to: null } } },
			rings: [
				{
					ringId: 'a',
					ringName: 'Study',
					ringColor: null,
					goalSeconds: HOUR,
					dailyDurationsMap: { '2026-01-05': 1800 },
				},
				{
					ringId: 'b',
					ringName: 'Work',
					ringColor: null,
					goalSeconds: HOUR,
					customDailyFocusGoal: { '2026-01-05': 4 * HOUR },
					dailyDurationsMap: { '2026-01-05': HOUR },
				},
			],
		});
		expect(within(screen.getByRole('group', { name: 'Current Streak' })).getByText('4 Days')).toBeTruthy();
		expect(hasDay('January 5, 2026 - Study: 30m / 1h (50.00%), Work: 1h / 4h (25.00%)')).toBe(true);
	});

	it('moves the calendar across years', () => {
		openModal();
		expect(getMonth()).toBe('January 2026');
		fireEvent.click(screen.getAllByRole('button', { name: 'Previous month' }).pop() as HTMLElement);
		expect(getMonth()).toBe('December 2025');
		expect(hasDay('December 31, 2025 - 0m / 1h - 0.00%')).toBe(true);
		fireEvent.click(screen.getByRole('button', { name: 'Next year' }));
		expect(getMonth()).toBe('December 2026');
	});

	it.fails('says "1 Day" for a streak of one day (known bug)', () => {
		openModal({ streakData: { currentStreak: { days: 1, from: '2026-01-10', to: '2026-01-10' } } });
		expect(within(screen.getByRole('group', { name: 'Current Streak' })).getByText('1 Day')).toBeTruthy();
	});

	it.fails('stays in February when going from a leap day to the next year (known bug)', () => {
		vi.setSystemTime(new Date('2028-02-29T12:00:00'));
		openModal();
		fireEvent.click(screen.getByRole('button', { name: 'Next year' }));
		expect(getMonth()).toBe('February 2029');
	});

	it.fails('goes to February with Page Down from January 31 (known bug)', () => {
		openModal();
		fireEvent.keyDown(screen.getAllByLabelText(/^January 31, 2026/)[0], { key: 'PageDown' });
		expect(getMonth()).toBe('February 2026');
	});
});
