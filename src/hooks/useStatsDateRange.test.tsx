import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithApp } from '../test-utils/render';
import { getAllDaysInWeekFromDate } from '../utils/date.utils';
import { useStatsDateRange } from './useStatsDateRange';

const Card = (options: Parameters<typeof useStatsDateRange>[0]) => {
	const range = useStatsDateRange(options);
	return (
		<>
			<output aria-label="Requested dates">{`${range.apiStartDate} to ${range.apiEndDate}`}</output>
			{['Week', 'Month', 'All', 'Custom'].map((interval) => (
				<button key={interval} onClick={() => range.setSelectedInterval(interval)}>
					{interval}
				</button>
			))}
			<button onClick={() => range.setIsModalPickDateRangeOpen(true)}>Pick dates</button>
			{range.renderDateRangePicker()}
			{range.renderCustomDateModal()}
		</>
	);
};

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const requested = () => screen.getByLabelText('Requested dates').textContent;

describe('useStatsDateRange', () => {
	beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 7, 12) }));

	const renderWeek = () =>
		renderWithApp(<Card initialInterval="Week" initialDates={getAllDaysInWeekFromDate(new Date())} />);

	it('asks for the chosen period, and moves with the arrows', () => {
		renderWeek();
		expect(requested()).toBe('January 5, 2026 to January 11, 2026');
		click('Next week');
		expect(requested()).toBe('January 12, 2026 to January 18, 2026');
		click('Previous week');
		click('Previous week');
		expect(requested()).toBe('December 29, 2025 to January 4, 2026');
	});

	it('asks for the new period when the interval changes', () => {
		renderWeek();
		click('Month');
		expect(requested()).toBe('January 1, 2026 to January 31, 2026');
	});

	it('has no dates and no arrows for All', () => {
		renderWeek();
		click('All');
		expect(requested()).toBe(' to ');
		expect(screen.queryByRole('button', { name: /^(Previous|Next)/ })).toBeNull();
	});

	it('asks for the custom range picked in the pop-up', async () => {
		renderWithApp(
			<Card
				initialInterval="Custom"
				initialDates={[new Date(2026, 0, 5, 12)]}
				initialStartDate={new Date(2026, 0, 5, 12)}
				initialEndDate={new Date(2026, 0, 6, 12)}
			/>
		);
		expect(requested()).toBe('January 5, 2026 to January 6, 2026');
		click('Pick dates');
		click('End date: January 6, 2026');
		click('January 20, 2026');
		click('Ok');
		click('Confirm');
		await waitFor(() => expect(requested()).toBe('January 5, 2026 to January 20, 2026'));
	});
});
