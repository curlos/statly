import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderWithApp } from '../test-utils/render';
import StatlyLogo from './StatlyLogo';

describe('StatlyLogo', () => {
	beforeEach(() => localStorage.clear());

	it.each([
		['black', 'steel-amber', '#000'],
		['white', 'checkerboard', '#fff'],
	])('has a solid %s eye in %s', (_name, uiTheme, fill) => {
		localStorage.setItem('ui-theme', uiTheme);
		renderWithApp(<StatlyLogo />);
		const logo = screen.getByRole('img', { name: 'Statly' });
		expect(logo.querySelector('circle')?.getAttribute('fill')).toBe(fill);
		expect(logo.getAttribute('class')).toContain('text-[var(--theme-color)]');
	});
});
