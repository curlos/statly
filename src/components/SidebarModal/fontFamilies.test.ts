import { describe, expect, it } from 'vitest';
import { FONT_FAMILIES, FONT_USED_IN, resolveFontFamily } from './fontFamilies';
import { UI_THEMES } from './uiThemes';

describe('font data', () => {
	it('only names fonts and themes that exist', () => {
		const labels = UI_THEMES.map(({ label }) => label);
		Object.entries(FONT_USED_IN).forEach(([font, themes]) => {
			expect(FONT_FAMILIES).toContain(font);
			themes.forEach((theme) => expect(labels).toContain(theme));
		});
	});
});

describe('resolveFontFamily', () => {
	it('keeps a font that can be picked', () => {
		FONT_FAMILIES.forEach((font) => expect(resolveFontFamily(font)).toBe(font));
	});

	it.each(['Pokemon Emerald', 'Pokemon DPPt'])('replaces %s with Pixel Operator', (font) => {
		expect(resolveFontFamily(font)).toBe('Pixel Operator');
	});

	it.each(['Bio Sans', 'Kirsty', 'BF Modernista', '', null, undefined])('gives %s the default font', (font) => {
		expect(resolveFontFamily(font)).toBe('Default');
	});
});
