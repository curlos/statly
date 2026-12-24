import { act, fireEvent, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeUserSettings } from '../../test-utils/fixtures';
import { renderWithApp } from '../../test-utils/render';
import type { UserSettings } from '../../types/api';
import InputNumUserSettings from './InputNumUserSettings';

type Props = ComponentProps<typeof InputNumUserSettings>;

const userSettings = makeUserSettings() as unknown as UserSettings;
const editUserSettings = vi.fn<Props['editUserSettings']>();
const input = () => screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Max' });
const type = (value: string) => fireEvent.change(input(), { target: { value } });
const wait = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

const renderInput = (props: Partial<Props> = {}) =>
	renderWithApp(
		<InputNumUserSettings
			defaultValue={25}
			name="Max"
			page="focus-records-page"
			{...{ userSettings, editUserSettings }}
			{...props}
		/>
	);

describe('InputNumUserSettings', () => {
	beforeEach(() => {
		editUserSettings.mockClear();
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	});

	it('saves the records per page once the user stops typing, keeping all other settings', async () => {
		renderInput();
		expect(input().value).toBe('25');
		type('3');
		await wait(500);
		type('30');
		await wait(1000);
		expect(editUserSettings).toHaveBeenCalledTimes(1);
		const pages = editUserSettings.mock.calls[0][0].pages;
		expect(Number(pages?.focusRecords?.maxFocusRecordsPerPage)).toBe(30);
		expect(pages).toMatchObject({
			focusRecords: { taskIdIncludeFocusRecordsFromSubtasks: true },
			completedTasks: { maxDaysPerPage: 7 },
			focusHoursGoal: { rings: [{ id: 'ring-1' }] },
		});
	});

	it('saves the days per page for completed tasks', async () => {
		renderInput({ page: 'completed-tasks-page', defaultValue: 7, minNum: 7, maxNum: 14 });
		type('10');
		await wait(1000);
		const pages = editUserSettings.mock.calls[0][0].pages;
		expect(Number(pages?.completedTasks?.maxDaysPerPage)).toBe(10);
		expect(pages).toMatchObject({ focusRecords: { maxFocusRecordsPerPage: 25 } });
	});

	it.each([
		['4', 'Number must be greater than or equal to 5.'],
		['101', 'Number must be less than or equal to 100.'],
		['', 'Invalid input.'],
	])('explains what is wrong with "%s" and does not save, until it is fixed', async (value, message) => {
		renderInput();
		type(value);
		await wait(1000);
		expect(screen.getByRole('alert').textContent).toBe(message);
		expect(editUserSettings).not.toHaveBeenCalled();

		type('100');
		await wait(1000);
		expect(screen.getByRole('alert').textContent).toBe('');
		expect(editUserSettings).toHaveBeenCalledTimes(1);
	});

	it("saves a ring's goal days in that ring", async () => {
		const handleUpdateRingSetting = vi.fn<NonNullable<Props['handleUpdateRingSetting']>>();
		renderInput({ page: 'focus-time-goal-page', ringId: 'ring-1', handleUpdateRingSetting });
		type('5');
		await wait(1000);
		const [ringId, property, value] = handleUpdateRingSetting.mock.calls[0];
		expect([ringId, property, Number(value)]).toEqual(['ring-1', 'goalDays', 5]);
		expect(editUserSettings).not.toHaveBeenCalled();
	});

	it('saves the goal days of all rings together, keeping the rest of that setting', async () => {
		const handleUpdateUserSettingForPage = vi.fn<NonNullable<Props['handleUpdateUserSettingForPage']>>();
		renderInput({
			page: 'focus-time-goal-page',
			pageLevel: true,
			pageProperty: 'combinedRings',
			currentPageValue: { showStreakCount: true, goalDays: 25 },
			handleUpdateUserSettingForPage,
		});
		type('6');
		await wait(1000);
		const [page, property, value] = handleUpdateUserSettingForPage.mock.calls[0];
		const { goalDays, ...rest } = value as { goalDays: number };
		expect([page, property, Number(goalDays), rest]).toEqual([
			'focusHoursGoal',
			'combinedRings',
			6,
			{ showStreakCount: true },
		]);
	});
});
