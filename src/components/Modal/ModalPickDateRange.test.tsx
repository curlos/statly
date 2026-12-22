import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithApp } from '../../test-utils/render';
import ModalPickDateRange from './ModalPickDateRange';

const App = () => {
	const [isModalOpen, setIsModalOpen] = useState(false);
	const [startDate, setStartDate] = useState(new Date(2026, 0, 5, 12));
	const [endDate, setEndDate] = useState(new Date(2026, 0, 11, 12));
	return (
		<>
			<button onClick={() => setIsModalOpen(true)}>Open</button>
			<p data-testid="range">{`${startDate.toDateString()} - ${endDate.toDateString()}`}</p>
			<ModalPickDateRange {...{ isModalOpen, setIsModalOpen, startDate, setStartDate, endDate, setEndDate }} />
		</>
	);
};

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const modal = () => screen.queryByRole('dialog', { name: 'Pick a custom date range' });
const range = () => screen.getByTestId('range').textContent;
const openAndPickStart = async () => {
	click('Open');
	click('Start date: January 5, 2026');
	click('January 2, 2026');
	click('Ok');
	// The calendar fades out, and has its own Cancel button
	await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Date picker' })).toBeNull());
};

describe('ModalPickDateRange', () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 7, 12) });
		renderWithApp(<App />);
	});

	it('is closed until opened, and Confirm saves the range and closes it', async () => {
		expect(modal()).toBeNull();
		await openAndPickStart();
		click('Confirm');
		expect(range()).toBe('Fri Jan 02 2026 - Sun Jan 11 2026');
		await waitFor(() => expect(modal()).toBeNull());
	});

	it.each(['Cancel', 'Escape'])('%s closes it and throws the change away', async (how) => {
		await openAndPickStart();
		if (how === 'Cancel') click('Cancel');
		else fireEvent.keyDown(modal()!, { key: 'Escape' });
		await waitFor(() => expect(modal()).toBeNull());
		expect(range()).toBe('Mon Jan 05 2026 - Sun Jan 11 2026');
		click('Open');
		expect(screen.getByRole('button', { name: 'Start date: January 5, 2026' })).toBeTruthy();
	});
});
