import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithApp } from '../../test-utils/render';
import GoalSecondsInput from './GoalSecondsInput';

const save = vi.fn(async () => undefined);
const input = (name: string) => screen.getByRole<HTMLInputElement>('spinbutton', { name });
const type = (name: string, value: string) => fireEvent.change(input(name), { target: { value } });
const wait = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));
const error = () => screen.getByRole('alert').textContent;

// 1 hour 30 minutes
const renderInput = (props = {}) =>
	renderWithApp(<GoalSecondsInput defaultValue={5400} ringId="ring-1" handleUpdateRingSetting={save} {...props} />);

describe('GoalSecondsInput', () => {
	beforeEach(() => {
		save.mockClear();
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	});

	it('shows the goal in hours and minutes, and saves nothing by itself', async () => {
		renderInput();
		expect([input('Hours').value, input('Minutes').value]).toEqual(['1', '30']);
		await wait(2000);
		expect(save).not.toHaveBeenCalled();
	});

	it('saves the new goal once, a second after the last change', async () => {
		renderInput();
		type('Hours', '2');
		await wait(900);
		type('Minutes', '15');
		await wait(900);
		expect(save).not.toHaveBeenCalled();
		await wait(100);
		// 2 x 3600 + 15 x 60
		expect(save.mock.calls).toEqual([['ring-1', 'goalSeconds', 8100]]);
	});

	it("saves one day's own goal next to the goals of other days", async () => {
		renderInput({ customDateKey: '2026-01-07', customDailyFocusGoal: { '2026-01-06': 60, '2026-01-07': 5400 } });
		type('Hours', '0');
		await wait(1000);
		expect(save.mock.calls).toEqual([['ring-1', 'customDailyFocusGoal', { '2026-01-06': 60, '2026-01-07': 1800 }]]);
	});

	it.each([
		['Hours', '24', 'Hours must be less than or equal to 23.'],
		['Minutes', '60', 'Minutes must be less than or equal to 59.'],
		['Hours', '-1', 'Values must be positive.'],
		['Hours', '', 'Invalid input.'],
	])('explains what is wrong with %s "%s" and does not save', async (name, value, message) => {
		renderInput();
		type(name, value);
		await wait(1000);
		expect(error()).toBe(message);
		expect(save).not.toHaveBeenCalled();
	});

	it('removes the message after a valid change', async () => {
		renderInput();
		type('Hours', '24');
		await wait(1000);
		type('Hours', '3');
		await wait(1000);
		expect(error()).toBe('');
		expect(save).toHaveBeenCalledTimes(1);
	});

	it.fails('removes the message when the user puts the old goal back (known bug)', async () => {
		renderInput();
		type('Hours', '24');
		await wait(1000);
		type('Hours', '1');
		await wait(1000);
		expect(error()).toBe('');
	});
});
