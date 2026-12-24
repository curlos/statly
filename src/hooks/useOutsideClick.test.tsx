import { fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import useOutsideClick from './useOutsideClick';

const Menu = ({ onClose, isOpen = true }: { onClose: () => void; isOpen?: boolean }) => {
	const menuRef = useRef<HTMLDivElement>(null);
	const toggleRef = useRef<HTMLButtonElement>(null);
	const contextMenuRef = useRef<HTMLDivElement>(null);
	useOutsideClick(menuRef, toggleRef, [contextMenuRef], onClose);
	return (
		<>
			<button ref={toggleRef}>Toggle</button>
			{isOpen && (
				<div ref={menuRef}>
					<span>Inside</span>
				</div>
			)}
			<div ref={contextMenuRef}>Context menu</div>
			<p>Elsewhere</p>
		</>
	);
};

describe('useOutsideClick', () => {
	it.each([
		['Elsewhere', 1],
		['Inside', 0],
		['Toggle', 0],
		['Context menu', 0],
	])('a click on "%s" closes the menu %i times', (text, times) => {
		const onClose = vi.fn();
		render(<Menu onClose={onClose} />);
		fireEvent.mouseDown(screen.getByText(text));
		expect(onClose).toHaveBeenCalledTimes(times);
	});

	it('does nothing while the menu is closed', () => {
		const onClose = vi.fn();
		render(<Menu onClose={onClose} isOpen={false} />);
		fireEvent.mouseDown(screen.getByText('Elsewhere'));
		expect(onClose).not.toHaveBeenCalled();
	});

	it('stops listening once the menu is gone', () => {
		const onClose = vi.fn();
		render(<Menu onClose={onClose} />).unmount();
		fireEvent.mouseDown(document.body);
		expect(onClose).not.toHaveBeenCalled();
	});
});
