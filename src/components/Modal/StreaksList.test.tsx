import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithApp } from '../../test-utils/render';
import StreaksList, { type SortOption } from './StreaksList';

const STREAKS = [
	{ days: 3, from: '2026-01-01', to: '2026-01-03' },
	{ days: 10, from: '2025-06-01', to: '2025-06-10' },
	{ days: 1, from: '2025-12-31', to: '2025-12-31' },
	{ days: 3, from: '2025-03-01', to: '2025-03-03' },
];
const getStreaks = () => screen.getAllByRole('listitem').map((item) => item.getAttribute('aria-label'));

const TEN_DAYS = '10 days, Jun 1, 2025 to Jun 10, 2025';
const NEW_THREE_DAYS = '3 days, Jan 1, 2026 to Jan 3, 2026';
const OLD_THREE_DAYS = '3 days, Mar 1, 2025 to Mar 3, 2025';
const ONE_DAY = '1 day, Dec 31, 2025 to Dec 31, 2025';

describe('StreaksList', () => {
	it.each<[SortOption, string[]]>([
		// Streaks of the same length show the newer one first
		['longest', [TEN_DAYS, NEW_THREE_DAYS, OLD_THREE_DAYS, ONE_DAY]],
		['shortest', [ONE_DAY, NEW_THREE_DAYS, OLD_THREE_DAYS, TEN_DAYS]],
		['recent', [NEW_THREE_DAYS, ONE_DAY, TEN_DAYS, OLD_THREE_DAYS]],
		['oldest', [OLD_THREE_DAYS, TEN_DAYS, ONE_DAY, NEW_THREE_DAYS]],
	])('ranks streaks by %s', (sortBy, expected) => {
		renderWithApp(<StreaksList allStreaks={STREAKS} sortBy={sortBy} />);
		expect(getStreaks()).toEqual(expected.map((text, index) => `Rank ${index + 1}: ${text}`));
	});

	it('marks only the current streak', () => {
		renderWithApp(<StreaksList allStreaks={STREAKS} currentStreak={STREAKS[0]} sortBy="longest" />);
		expect(screen.getAllByText('Current Streak')).toHaveLength(1);
		expect(getStreaks()[1]).toBe(`Rank 2: ${NEW_THREE_DAYS}, current streak`);
	});

	it('says when there are no streaks', () => {
		renderWithApp(<StreaksList allStreaks={[]} sortBy="longest" />);
		expect(screen.getByText('No streaks found')).toBeTruthy();
	});

	it('shows 10 per page, keeps counting on the next page, and starts over when the sorting changes', () => {
		// 12 streaks of 1 to 12 days
		const streaks = Array.from({ length: 12 }, (_, index) => ({ days: index + 1, from: null, to: null }));
		const { rerender } = renderWithApp(<StreaksList allStreaks={streaks} sortBy="longest" />);
		expect(getStreaks()).toHaveLength(10);

		fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
		expect(getStreaks()).toEqual(['Rank 11: 2 days', 'Rank 12: 1 day']);

		rerender(<StreaksList allStreaks={streaks} sortBy="shortest" />);
		expect(getStreaks()[0]).toBe('Rank 1: 1 day');
		expect(getStreaks()).toHaveLength(10);
	});
});
