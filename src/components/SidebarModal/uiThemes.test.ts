import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync } from 'fs';
import path from 'path';
import {
	DEFAULT_UI_THEME,
	LIGHT_THEMES,
	RENAMED_UI_THEMES,
	resolveUiTheme,
	THEME_ACCENT_COLORS,
	UI_THEMES,
} from './uiThemes';

const SRC = path.join(__dirname, '../..');
const pickerKeys = UI_THEMES.map((theme) => theme.key);
const styledKeys = pickerKeys.filter((key) => key !== 'default');

// The Smoke variants share one CSS file (prefix match), so check the base key's file.
const cssFileFor = (key: string) => path.join(SRC, 'themes', `${key.replace(/^smoke-(blue|red)$/, 'smoke')}.css`);

describe('UI theme data', () => {
	it('lists every theme in the picker only once', () => {
		expect(new Set(pickerKeys).size).toBe(pickerKeys.length);
	});

	it('shows Minimal first, but new accounts still get Steel & Amber', () => {
		expect(UI_THEMES[0]).toEqual({ key: 'default', label: 'Minimal' });
		expect(resolveUiTheme(undefined)).toBe('steel-amber');
	});

	it('gives every theme except Minimal an accent color', () => {
		expect(Object.keys(THEME_ACCENT_COLORS).sort()).toEqual([...styledKeys].sort());
	});

	it('only marks known themes as light', () => {
		LIGHT_THEMES.forEach((key) => expect(styledKeys).toContain(key));
	});

	it('has a CSS file for every theme', () => {
		styledKeys.forEach((key) => expect(existsSync(cssFileFor(key)), key).toBe(true));
	});

	it('has exactly one picture for every theme', () => {
		const pictures = readdirSync(path.join(SRC, 'assets/themes/previews'));
		expect(pictures.sort()).toEqual(pickerKeys.map((key) => `${key}.webp`).sort());
	});
});

describe('resolveUiTheme', () => {
	it('keeps a theme that exists', () => {
		pickerKeys.forEach((key) => expect(resolveUiTheme(key)).toBe(key));
	});

	it('gives a renamed theme its new key', () => {
		expect(resolveUiTheme('warzone')).toBe('steel-amber');
		expect(resolveUiTheme('bf1-blue')).toBe('smoke-blue');
		// Every theme except Minimal had another key before
		expect(Object.keys(RENAMED_UI_THEMES).map(resolveUiTheme).sort()).toEqual([...styledKeys].sort());
	});

	it.each(['hades', 'ink-marker', 'nope', 'constructor', '', null, undefined])(
		'gives %s the default theme',
		(key) => {
			expect(resolveUiTheme(key)).toBe(DEFAULT_UI_THEME);
		}
	);
});
