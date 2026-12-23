import { existsSync } from 'node:fs';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Wrapper } from '../pages/+Wrapper';
import { setTestUrl } from '../test-utils/testUrl';
import ErrorPage from './ErrorPage';

const BrokenPage = () => {
	throw new Error('This page broke');
};

describe('ErrorPage', () => {
	it('is shown instead of a blank screen when a page breaks', () => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		setTestUrl('/login');
		render(
			<Wrapper>
				<BrokenPage />
			</Wrapper>
		);
		expect(screen.getByRole('alert').textContent).toContain('Something went wrong');
	});

	it('shows a logo file that exists', () => {
		render(<ErrorPage />);
		expect(existsSync(`public${screen.getByAltText('Statly logo').getAttribute('src')}`)).toBe(true);
	});

	it('reloads the page with the button', () => {
		const reload = vi.fn();
		vi.stubGlobal('location', { ...window.location, reload });
		render(<ErrorPage />);
		fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
		expect(reload).toHaveBeenCalledOnce();
	});
});
