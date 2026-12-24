import { fireEvent, screen } from '@testing-library/react';
import { type ComponentProps, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithApp } from '../test-utils/render';
import SelectCalendar from './SelectCalendar';

type Props = Partial<ComponentProps<typeof SelectCalendar>>;

const Calendar = ({ start, ...props }: Props & { start: Date | null }) => {
	const [date, setDate] = useState(start);
	return (
		<>
			<p data-testid="picked">{date?.toLocaleString('en-US').replace('\u202f', ' ')}</p>
			<SelectCalendar dueDate={date} setDueDate={setDate} {...props} />
		</>
	);
};
const renderAt = (start: Date | null, props: Props = {}) => renderWithApp(<Calendar {...{ start }} {...props} />);

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const picked = () => screen.getByTestId('picked').textContent;
const heading = () => screen.getByRole('button', { name: /switch to/ }).textContent;
const pressed = () => screen.queryAllByRole('button', { pressed: true }).map((day) => day.getAttribute('aria-label'));
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
const focused = () => document.activeElement?.getAttribute('aria-label');
const focus = (name: string) => screen.getByRole('button', { name }).focus();

const JAN_7 = new Date(2026, 0, 7, 12);

describe('SelectCalendar', () => {
	beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: JAN_7 }));

	it('opens on the chosen month, or on this month when nothing is chosen', () => {
		renderAt(new Date(2025, 9, 20, 12)).unmount();
		renderAt(null);
		expect(heading()).toBe('January 2026');
		expect(pressed()).toEqual([]);
	});

	it('picks a day, also one of the next month shown at the end', () => {
		renderAt(new Date(2025, 9, 20, 12));
		expect(heading()).toBe('October 2025');
		expect(pressed()).toEqual(['October 20, 2025']);
		click('October 31, 2025');
		expect(picked()).toBe('10/31/2025, 12:00:00 PM');
		click('November 2, 2025');
		expect(picked()).toBe('11/2/2025, 12:00:00 PM');
		expect(heading()).toBe('November 2025');
	});

	it('keeps the chosen time of day', () => {
		renderAt(JAN_7, { time: '9:05 PM' });
		click('January 20, 2026');
		expect(picked()).toBe('1/20/2026, 9:05:00 PM');
	});

	it('moves by month and year without changing the chosen day', () => {
		renderAt(new Date(2026, 0, 31, 12));
		const steps = [
			['Next month', 'February 2026'],
			['Previous month', 'January 2026'],
			['Previous month', 'December 2025'],
			['Next year', 'December 2026'],
			['Previous year', 'December 2025'],
		];
		for (const [name, month] of steps) {
			click(name);
			expect(heading(), name).toBe(month);
		}
		expect(picked()).toBe('1/31/2026, 12:00:00 PM');
	});

	it.fails('goes from February 29 to February of the next year (known bug)', () => {
		renderAt(new Date(2028, 1, 29, 12));
		click('Next year');
		expect(heading()).toBe('February 2029');
	});

	it('picks a month from the year view, on its last day if it is shorter', () => {
		renderAt(new Date(2026, 0, 31, 12));
		click(/switch to year view/);
		expect(heading()).toBe('2026');
		click('February 2026');
		expect(heading()).toBe('February 2026');
		expect(pressed()).toEqual(['February 28, 2026']);
	});

	describe('with the keyboard', () => {
		it.each([
			['ArrowRight', 'January 8, 2026'],
			['ArrowLeft', 'January 6, 2026'],
			['ArrowDown', 'January 14, 2026'],
			['ArrowUp', 'December 31, 2025'],
			['Home', 'January 5, 2026'],
			['End', 'January 11, 2026'],
			['PageUp', 'December 7, 2025'],
			['PageDown', 'February 7, 2026'],
		])('%s goes from January 7 to %s', (key, day) => {
			renderAt(JAN_7);
			focus('January 7, 2026');
			press(key);
			expect(focused()).toBe(day);
			expect(picked()).toBe('1/7/2026, 12:00:00 PM');
		});

		it.fails('PageDown goes from January 31 to February, not March (known bug)', () => {
			renderAt(new Date(2026, 0, 31, 12));
			focus('January 31, 2026');
			press('PageDown');
			expect(focused()).toMatch(/^February/);
		});

		it('Enter confirms only the day that is already chosen', () => {
			const onConfirm = vi.fn();
			renderAt(JAN_7, { onConfirm });
			focus('January 8, 2026');
			press('Enter');
			expect(onConfirm).not.toHaveBeenCalled();
			focus('January 7, 2026');
			press('Enter');
			expect(onConfirm).toHaveBeenCalledTimes(1);
		});

		it('moves through the months, on into the next year', () => {
			renderAt(new Date(2026, 10, 15, 12));
			click(/switch to year view/);
			focus('November 2026');
			press('ArrowRight');
			expect(focused()).toBe('December 2026');
			press('ArrowRight');
			expect(focused()).toBe('January 2027');
			press('ArrowDown');
			expect(focused()).toBe('April 2027');
		});
	});

	it('marks and picks whole weeks when choosing a week', () => {
		const setConnectedCurrentDate = vi.fn();
		renderAt(JAN_7, { selectedInterval: 'Week', outerCurrentDate: JAN_7, setConnectedCurrentDate });
		expect(pressed()).toEqual([5, 6, 7, 8, 9, 10, 11].map((day) => `January ${day}, 2026`));
		click('January 20, 2026');
		expect(setConnectedCurrentDate.mock.calls[0][0].toDateString()).toBe('Tue Jan 20 2026');
	});
});
