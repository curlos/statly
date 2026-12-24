import { waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from '../mocks/handlers';
import { server } from '../mocks/server';
import { makeUserSettings } from '../test-utils/fixtures';
import { renderHookWithApp } from '../test-utils/render';
import { useThemeContext } from './useThemeContext';

const openWithTheme = (theme: Record<string, unknown>) => {
	server.use(http.get(`${API_URL}/user-settings`, () => HttpResponse.json(makeUserSettings({ theme }))));
	return renderHookWithApp(() => useThemeContext());
};

describe('theme color', () => {
	beforeEach(() => {
		localStorage.clear();
		document.documentElement.removeAttribute('style');
	});
	const cssColor = () => document.documentElement.style.getPropertyValue('--theme-color');

	it("is yellow in Minimal when there's no saved color", () => {
		localStorage.setItem('ui-theme', 'default');
		renderHookWithApp(() => useThemeContext(), { token: null });
		expect(cssColor()).toBe('#eab308');
	});

	it.each([
		['the saved color in Minimal', { uiTheme: 'default', color: 'green-500' }, '#22c55e'],
		["the theme's own color in other themes", { uiTheme: 'royal-blue', color: 'green-500' }, '#3FE3F5'],
	])('gives the page %s', async (_name, theme, color) => {
		openWithTheme(theme);
		await waitFor(() => expect(cssColor()).toBe(color));
	});
});

describe('saved themes', () => {
	beforeEach(() => localStorage.clear());

	it('shows a renamed theme under its new name, and remembers that name in the browser', async () => {
		const { result } = openWithTheme({ uiTheme: 'p4', colorMode: 'dark' });
		await waitFor(() => expect(result.current.uiTheme).toBe('sunshine'));
		expect(result.current.colorMode).toBe('light');
		expect(result.current.themeColorKey).toBe('#FFE200');
		expect(document.documentElement.dataset.uiTheme).toBe('sunshine');
		expect(localStorage.getItem('ui-theme')).toBe('sunshine');
	});

	it('uses an old name from the browser before the settings load', () => {
		localStorage.setItem('ui-theme', 'mgs');
		expect(openWithTheme({}).result.current.uiTheme).toBe('green-terminal');
	});

	it('shows Steel & Amber instead of a removed theme', async () => {
		localStorage.setItem('ui-theme', 'default');
		const { result } = openWithTheme({ uiTheme: 'hades' });
		await waitFor(() => expect(result.current.uiTheme).toBe('steel-amber'));
	});

	it('uses the default font instead of a removed one', async () => {
		localStorage.setItem('font-family', 'Jost');
		const { result } = openWithTheme({ uiTheme: 'default', fontFamily: 'Kirsty' });
		await waitFor(() => expect(result.current.selectedFontFamilyKey).toBe('Default'));
		expect(localStorage.getItem('font-family')).toBe('Default');
		expect(document.documentElement.style.fontFamily).toBe('');
	});

	it('keeps the chosen font, color and mode in the Minimal theme', async () => {
		const { result } = openWithTheme({
			uiTheme: 'default',
			fontFamily: 'Jost',
			color: 'green-500',
			colorMode: 'light',
		});
		await waitFor(() => expect(result.current.themeColorKey).toBe('green-500'));
		expect(document.documentElement.style.fontFamily).toContain('Jost');
		expect(result.current.colorMode).toBe('light');
	});
});
