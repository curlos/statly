// UI theme data shared by the theme picker and the theme context (plain data, so tests can import it).

export type UiTheme = { key: string; label: string };

// What new accounts get, and anyone whose saved theme doesn't exist anymore
export const DEFAULT_UI_THEME = 'steel-amber';

// Every theme, in the order the picker shows them. Each one has a picture in src/assets/themes/previews.
export const UI_THEMES: UiTheme[] = [
	{ key: 'default', label: 'Minimal' }, // Its saved key is still the old name
	{ key: 'steel-amber', label: 'Steel & Amber' },
	{ key: 'smoke', label: 'Smoke' },
	{ key: 'smoke-blue', label: 'Smoke Blue' },
	{ key: 'smoke-red', label: 'Smoke Red' },
	{ key: 'mint-night', label: 'Mint Night' },
	{ key: 'charcoal-red', label: 'Charcoal & Red' },
	{ key: 'red-halftone', label: 'Red Halftone' },
	{ key: 'red-neon', label: 'Red Neon' },
	{ key: 'neon-cave', label: 'Neon Cave' },
	{ key: 'green-terminal', label: 'Green Terminal' },
	{ key: 'royal-blue', label: 'Royal Blue' },
	{ key: 'blue-glass', label: 'Blue Glass' },
	{ key: 'gothic-blue', label: 'Gothic Blue' },
	{ key: 'pixel-blue', label: 'Pixel Blue' },
	{ key: 'pixel-lavender', label: 'Pixel Lavender' },
	{ key: 'sunshine', label: 'Sunshine' },
	{ key: 'checkerboard', label: 'Checkerboard' },
];

// Every theme except Minimal ignores the user's theme color and always uses its own accent color.
export const THEME_ACCENT_COLORS: Record<string, string> = {
	'steel-amber': '#F2A93B',
	smoke: '#EDE8DD',
	'smoke-blue': '#43B0D8',
	'smoke-red': '#FF5A3C',
	'mint-night': '#6BE3B0',
	'charcoal-red': '#C01D1D',
	'red-halftone': '#E5191C',
	'red-neon': '#FF5C57',
	'neon-cave': '#FFF200',
	'green-terminal': '#7DFFB0',
	'royal-blue': '#3FE3F5',
	'blue-glass': '#3AA0FF',
	'gothic-blue': '#B3202A',
	'pixel-blue': '#E8702A',
	'pixel-lavender': '#E03030',
	sunshine: '#FFE200',
	checkerboard: '#FAD02C',
};

// Themes with a light look (the rest, except Minimal, force dark mode).
export const LIGHT_THEMES = ['sunshine', 'checkerboard', 'pixel-lavender', 'pixel-blue'];

// The keys themes had before they were renamed, still saved in accounts, browsers and backups
export const RENAMED_UI_THEMES: Record<string, string> = {
	warzone: 'steel-amber',
	bf1: 'smoke',
	'bf1-blue': 'smoke-blue',
	'bf1-red': 'smoke-red',
	hades2: 'mint-night',
	rdr2: 'charcoal-red',
	p5: 'red-halftone',
	cyberpunk: 'red-neon',
	'dk-bananza': 'neon-cave',
	mgs: 'green-terminal',
	p3r: 'royal-blue',
	ff7r: 'blue-glass',
	sotn: 'gothic-blue',
	'pokemon-plat': 'pixel-blue',
	'pokemon-rse': 'pixel-lavender',
	p4: 'sunshine',
	'mario-wonder': 'checkerboard',
};

// The theme to show for a saved key: its new name if it was renamed, or Steel & Amber if it was removed or never set.
export const resolveUiTheme = (savedKey?: string | null): string => {
	const key = RENAMED_UI_THEMES[savedKey ?? ''] ?? savedKey;
	return UI_THEMES.find((theme) => theme.key === key)?.key ?? DEFAULT_UI_THEME;
};
