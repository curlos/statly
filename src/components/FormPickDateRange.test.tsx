import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { type ComponentProps, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithApp } from '../test-utils/render';
import FormPickDateRange from './FormPickDateRange';

type Props = Partial<ComponentProps<typeof FormPickDateRange>>;

const Form = (props: Props) => {
	const [startDate, setStartDate] = useState(new Date(2026, 0, 5, 12));
	const [endDate, setEndDate] = useState(new Date(2026, 0, 11, 12));
	return (
		<>
			<p data-testid="range">{`${startDate.toDateString()} - ${endDate.toDateString()}`}</p>
			<FormPickDateRange {...{ startDate, setStartDate, endDate, setEndDate }} {...props} />
		</>
	);
};

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const range = () => screen.getByTestId('range').textContent;

describe('FormPickDateRange', () => {
	beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 7, 12) }));

	const pickBoth = async () => {
		click('Start date: January 5, 2026');
		click('January 2, 2026');
		click('Ok');
		// The first calendar fades out
		await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
		click('End date: January 11, 2026');
		click('January 20, 2026');
		click('Ok');
	};

	it('changes the range only once confirmed', async () => {
		const onConfirm = vi.fn();
		renderWithApp(<Form onConfirm={onConfirm} />);
		await pickBoth();
		expect(range()).toBe('Mon Jan 05 2026 - Sun Jan 11 2026');
		expect(screen.getByRole('button', { name: 'Start date: January 2, 2026' })).toBeTruthy();
		click('Confirm');
		expect(range()).toBe('Fri Jan 02 2026 - Tue Jan 20 2026');
		expect(onConfirm).toHaveBeenCalledTimes(1);
	});

	it('changes the range right away when no confirmation is needed', async () => {
		const onUpdateStartOrEndDate = vi.fn();
		renderWithApp(<Form {...{ confirmBeforeUpdating: false, onUpdateStartOrEndDate }} />);
		expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull();
		await pickBoth();
		expect(range()).toBe('Fri Jan 02 2026 - Tue Jan 20 2026');
		const updates = onUpdateStartOrEndDate.mock.calls.map((dates) =>
			dates.map((date: Date | null) => date?.toDateString() ?? null)
		);
		expect(updates).toEqual([
			['Fri Jan 02 2026', null],
			[null, 'Tue Jan 20 2026'],
		]);
	});

	it('forgets a day picked in the calendar when that is cancelled', () => {
		renderWithApp(<Form confirmBeforeUpdating={false} />);
		click('Start date: January 5, 2026');
		click('January 2, 2026');
		click('Cancel');
		expect(range()).toBe('Mon Jan 05 2026 - Sun Jan 11 2026');
	});

	it('can ask for only a start date', () => {
		renderWithApp(<Form hideEndDate />);
		expect(screen.getByRole('button', { name: /^Start date/ })).toBeTruthy();
		expect(screen.queryByRole('button', { name: /^End date/ })).toBeNull();
	});

	describe('typing a date', () => {
		const type = (value: string) => {
			renderWithApp(<Form confirmBeforeUpdating={false} />);
			vi.useRealTimers();
			vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: new Date(2026, 0, 7, 12) });
			click('Start date: January 5, 2026');
			fireEvent.change(screen.getByLabelText('Search date'), { target: { value } });
			act(() => void vi.advanceTimersByTime(1000));
		};

		it('picks that date', () => {
			type('Dec 24, 2025');
			click('Ok');
			expect(range()).toBe('Wed Dec 24 2025 - Sun Jan 11 2026');
		});

		it.fails('picks the same day when it is typed like 2025-12-24 (known bug)', () => {
			type('2025-12-24');
			click('Ok');
			expect(range()).toBe('Wed Dec 24 2025 - Sun Jan 11 2026');
		});

		it('says when it is not a date, and keeps the old one', () => {
			type('not a date');
			expect(screen.getByRole('alert').textContent).toBe('Date is invalid');
			click('Ok');
			expect(range()).toBe('Mon Jan 05 2026 - Sun Jan 11 2026');
		});
	});
});
