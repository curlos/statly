import { fireEvent, render, screen } from '@testing-library/react';
import { type ReactNode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useDialogFocus } from './useDialogFocus';

const Dialog = ({ name, onClose, children }: { name: string; onClose?: () => void; children?: ReactNode }) => {
	const ref = useDialogFocus(true, onClose);
	return (
		<div ref={ref} role="dialog" aria-modal="true" aria-label={name} tabIndex={-1}>
			{children}
		</div>
	);
};

const button = (name: string) => screen.getByRole('button', { name });
const focused = () => document.activeElement;
// jsdom doesn't move focus on Tab, so an unhandled Tab (left to the browser) returns true here
const pressTab = (shiftKey = false) => fireEvent.keyDown(focused()!, { key: 'Tab', shiftKey });

describe('useDialogFocus', () => {
	it('moves focus into the dialog, and back to the button that opened it on close', () => {
		const App = () => {
			const [isOpen, setIsOpen] = useState(false);
			return (
				<>
					<button onClick={() => setIsOpen(true)}>Open</button>
					{isOpen && <Dialog name="Settings" onClose={() => setIsOpen(false)} />}
				</>
			);
		};
		render(<App />);
		button('Open').focus();
		fireEvent.click(button('Open'));
		expect(focused()).toBe(screen.getByRole('dialog', { name: 'Settings' }));

		fireEvent.keyDown(focused()!, { key: 'Escape' });
		expect(screen.queryByRole('dialog')).toBeNull();
		expect(focused()).toBe(button('Open'));
	});

	it('keeps Tab and Shift+Tab inside the dialog', () => {
		render(
			<>
				<Dialog name="Settings">
					<button>First</button>
					<button>Middle</button>
					<button>Last</button>
					<button disabled>Disabled</button>
					<button style={{ display: 'none' }}>Hidden</button>
				</Dialog>
				<button>Behind</button>
			</>
		);
		pressTab();
		expect(focused()).toBe(button('First'));
		pressTab(true);
		expect(focused()).toBe(button('Last'));
		pressTab();
		expect(focused()).toBe(button('First'));

		button('Middle').focus();
		expect(pressTab()).toBe(true);
		expect(focused()).toBe(button('Middle'));
	});

	it('counts a group of radio buttons as one stop, the checked one', () => {
		render(
			<Dialog name="Sort">
				<button>First</button>
				<input type="radio" name="sort" aria-label="Newest" defaultChecked />
				<input type="radio" name="sort" aria-label="Oldest" />
			</Dialog>
		);
		screen.getByLabelText('Newest').focus();
		pressTab();
		expect(focused()).toBe(button('First'));
		pressTab(true);
		expect(focused()).toBe(screen.getByLabelText('Newest'));
	});

	it('lets an open list inside the dialog handle Escape itself', () => {
		const onClose = vi.fn();
		render(
			<Dialog name="Settings" onClose={onClose}>
				<ul role="listbox">
					<li role="option" aria-selected tabIndex={0}>
						Week
					</li>
				</ul>
				<button>Save</button>
			</Dialog>
		);
		screen.getByRole('option').focus();
		fireEvent.keyDown(focused()!, { key: 'Escape' });
		expect(onClose).not.toHaveBeenCalled();
		button('Save').focus();
		fireEvent.keyDown(focused()!, { key: 'Escape' });
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it('gives focus back to the dialog underneath when one on top closes', () => {
		const App = ({ confirm }: { confirm: boolean }) => (
			<>
				<Dialog name="Settings" />
				{confirm && <Dialog name="Are you sure?" />}
			</>
		);
		const { rerender } = render(<App confirm={false} />);
		rerender(<App confirm />);
		expect(focused()).toBe(screen.getByRole('dialog', { name: 'Are you sure?' }));
		rerender(<App confirm={false} />);
		expect(focused()).toBe(screen.getByRole('dialog', { name: 'Settings' }));
	});

	it('leaves focus and keys alone while inactive', () => {
		const onClose = vi.fn();
		const Closed = () => (
			<div ref={useDialogFocus(false, onClose)}>
				<button>Inside</button>
			</div>
		);
		render(<Closed />);
		expect(focused()).toBe(document.body);
		fireEvent.keyDown(button('Inside'), { key: 'Escape' });
		expect(onClose).not.toHaveBeenCalled();
	});
});
