import { fireEvent, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithApp } from '../../test-utils/render';
import ModalConfirmDelete from './ModalConfirmDelete';

const open = (props: Partial<ComponentProps<typeof ModalConfirmDelete>> = {}) => {
	const onClose = vi.fn();
	const onConfirm = vi.fn();
	renderWithApp(
		<ModalConfirmDelete
			isOpen
			title="Delete it?"
			counts={{ tasks: 1234 }}
			isDeleting={false}
			onClose={onClose}
			onConfirm={onConfirm}
			{...props}
		/>
	);
	return { onClose, onConfirm };
};
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

describe('the delete confirmation', () => {
	it('says what will be deleted and that it is permanent', () => {
		open();
		expect(screen.getByRole('alertdialog', { name: 'Delete it?' })).toBeTruthy();
		expect(screen.getByText('Deleting 1,234 documents')).toBeTruthy();
		expect(screen.getByText('This action cannot be undone!')).toBeTruthy();
	});

	it('lists every kind of data when there are several, also the ones with none', () => {
		open({ counts: { focusRecords: 2000, tasks: 0, projects: 3, projectGroups: 1 } });
		expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
			'- 2,000 focus records',
			'- 0 tasks',
			'- 3 projects',
			'- 1 project groups',
		]);
	});

	it('leaves out the counts when asked to', () => {
		open({ showCounts: false });
		expect(screen.queryByText(/documents/)).toBeNull();
	});

	it('deletes only on Confirm Delete', () => {
		const { onClose, onConfirm } = open();
		fireEvent.click(button('Cancel'));
		expect([onClose.mock.calls.length, onConfirm.mock.calls.length]).toEqual([1, 0]);
		fireEvent.click(button('Confirm Delete'));
		expect([onClose.mock.calls.length, onConfirm.mock.calls.length]).toEqual([1, 1]);
	});

	it("can't be confirmed again or cancelled while deleting", () => {
		open({ isDeleting: true });
		expect(button('Deleting...').disabled).toBe(true);
		expect(button('Cancel').disabled).toBe(true);
	});

	it("can't be confirmed until it's allowed, but can be cancelled", () => {
		open({ isConfirmDisabled: true });
		expect(button('Confirm Delete').disabled).toBe(true);
		expect(button('Cancel').disabled).toBe(false);
	});

	it('shows nothing while closed', () => {
		open({ isOpen: false });
		expect(screen.queryByRole('alertdialog')).toBeNull();
	});
});
