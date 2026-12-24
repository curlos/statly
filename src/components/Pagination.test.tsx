import { fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithApp } from '../test-utils/render';
import Pagination from './Pagination';

const Pages = ({ start, total }: { start: number; total: number }) => {
	const [page, setPage] = useState(start);
	return <Pagination total={total} totalPages={total} currentPage={page} setCurrentPage={setPage} />;
};
const renderPages = (start: number, total: number) => renderWithApp(<Pages {...{ start, total }} />);

const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const current = () => document.querySelector('[aria-current="page"]')?.textContent;
const shown = () =>
	screen
		.getAllByRole('button')
		.map(({ textContent }) => textContent)
		.filter((text) => !/[<>]/.test(text ?? ''))
		.join(' ');

const originalWidth = window.innerWidth;
afterEach(() => void (window.innerWidth = originalWidth));

describe('Pagination', () => {
	it.each([
		[1, 1, '1'],
		[2, 3, '1 2 3'],
		[9, 9, '1 2 3 4 5 6 7 8 9'],
		[1, 20, '1 2 3 4 5 6 7 8 9 ... 20'],
		[10, 20, '1 ... 6 7 8 9 10 11 12 13 14 ... 20'],
		[20, 20, '1 ... 12 13 14 15 16 17 18 19 20'],
		// Only one page is left out at each end, and that page is the first or last one
		[6, 11, '1 2 3 4 5 6 7 8 9 10 11'],
	])('on page %i of %i, shows %s', (page, total, expected) => {
		renderPages(page, total);
		expect(shown()).toBe(expected);
		expect(current()).toBe(String(page));
	});

	it('shows fewer pages on a phone', () => {
		window.innerWidth = 390;
		renderPages(10, 20);
		expect(shown()).toBe('1 ... 10 ... 20');
	});

	it('goes to the clicked, next, previous, first and last page', () => {
		renderPages(5, 20);
		const steps: [string, string][] = [
			['Page 7', '7'],
			['Next page', '8'],
			['Previous page', '7'],
			['Last page', '20'],
			['First page', '1'],
			['20', '20'],
			['1', '1'],
		];
		for (const [name, page] of steps) {
			fireEvent.click(button(name));
			expect(current(), name).toBe(page);
		}
	});

	it.each([
		[1, ['First page', 'Previous page'], ['Next page', 'Last page']],
		[3, ['Next page', 'Last page'], ['First page', 'Previous page']],
	])("on page %i of 3, can't go further that way", (page, off, on) => {
		renderPages(page, 3);
		expect(off.map((name) => button(name).disabled)).toEqual([true, true]);
		expect(on.map((name) => button(name).disabled)).toEqual([false, false]);
	});

	it('jumps to a typed page, but not past the last one', () => {
		renderPages(1, 20);
		const jumpTo = (value: string) => {
			fireEvent.click(button('Jump to page'));
			fireEvent.change(screen.getByLabelText('Go to page'), { target: { value } });
			fireEvent.click(button('Ok'));
		};
		jumpTo('21');
		expect(current()).toBe('1');
		fireEvent.change(screen.getByLabelText('Go to page'), { target: { value: '17' } });
		fireEvent.click(button('Ok'));
		expect(current()).toBe('17');
	});
});
