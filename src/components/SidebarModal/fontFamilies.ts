// The fonts people can pick (plain data, so the theme context and tests can import it).
export const FONT_FAMILIES = [
	'Default',
	'Mozilla Headline',
	'Mozilla Text',
	'Jost',
	'Comic Neue',
	// Fonts from the UI themes (each theme still uses its own fonts; these can be picked for the Minimal theme).
	// Which themes use them is listed in FONT_USED_IN.
	'Cinzel',
	'Alegreya Sans',
	'Alegreya Sans SC',
	'Barlow',
	'Barlow Condensed',
	'M PLUS Rounded 1c',
	'M PLUS 1p',
	'Anton',
	'Archivo',
	'Abril Fatface',
	'Rajdhani',
	'Belleza',
	'VT323',
	'Bebas Neue',
	'Patua One',
	'Zilla Slab',
	'Playfair Display',
	'DotGothic16',
	'UnifrakturMaguntia',
	'Fredoka',
	'Pixel Operator',
	'Nunito',
];

// Which UI themes use each font, shown next to its name in the list
export const FONT_USED_IN: Record<string, string[]> = {
	Jost: ['Royal Blue', 'Smoke'],
	Cinzel: ['Mint Night'],
	'Alegreya Sans': ['Mint Night'],
	'Alegreya Sans SC': ['Mint Night'],
	Barlow: ['Steel & Amber', 'Royal Blue'],
	'Barlow Condensed': ['Royal Blue'],
	'M PLUS Rounded 1c': ['Sunshine'],
	'M PLUS 1p': ['Sunshine'],
	Anton: ['Red Halftone'],
	Archivo: ['Red Halftone'],
	'Abril Fatface': ['Red Halftone'],
	Rajdhani: ['Red Neon'],
	Belleza: ['Blue Glass'],
	VT323: ['Green Terminal'],
	'Patua One': ['Charcoal & Red'],
	'Zilla Slab': ['Charcoal & Red'],
	DotGothic16: ['Gothic Blue'],
	UnifrakturMaguntia: ['Gothic Blue'],
	Fredoka: ['Checkerboard'],
	Nunito: ['Neon Cave'],
	'Pixel Operator': ['Pixel Blue', 'Pixel Lavender'],
};

// Removed fonts that have a close replacement
const REPLACED_FONTS: Record<string, string> = {
	'Pokemon Emerald': 'Pixel Operator',
	'Pokemon DPPt': 'Pixel Operator',
};

// The font to use for a saved name: its replacement if it has one, Default if it was removed or never set.
export const resolveFontFamily = (savedName?: string | null): string => {
	const name = REPLACED_FONTS[savedName ?? ''] ?? savedName;
	return name && FONT_FAMILIES.includes(name) ? name : 'Default';
};
