# Adding a new UI theme

Instructions for an LLM (or a person) adding a new **UI Theme** to Statly.

Follow the repo's `CLAUDE.md`: plan first, check in with the user, keep changes small, then summarize.

## Rules
- **Name it by how it looks** ("Steel & Amber", "Neon Cave"), never after a game, film, brand or person. That goes for
  the key, label, file names, CSS variables and comments too.
- **Free fonts only:** OFL or another license that allows websites, with its license file next to the font.
- **Draw all art yourself.** No icons, logos, screenshots, characters, fonts or text taken from a game or another product.
  Being inspired by a look (colors, layout, mood) is fine; copying its art isn't.

---

## 1. Plan the look

1. **Write down what the theme looks like**, concretely:
   - background (color, gradient, texture, vignette, scanlines, grain…)
   - panel/box shape and border (thin line? thick frame? cut corners? slanted?)
   - **how selection looks** (highlight bar? outline? filled tag? black band?). This is the most recognizable part of a
     theme; reuse it for selected buttons, tabs, sidebar current page and hovered menu rows.
   - title/heading style and **casing**
   - accent colors
   - decorative motifs (corner nodes, diamonds, tabs, brush strokes, sparkles…)
2. **Pick a font** that is free (OFL) and has **upper and lower case** unless the theme only uses caps.
3. **Report back to the user before building**: how Statly would look (page, titles, cards, buttons, tabs, sidebar,
   modals, dropdowns, cursors) and the file list. Wait for approval.

## 2. Assets

- **Fonts: bundle locally. Never call the Google Fonts API.** Check first whether the font is already bundled, or on
  Fontsource (`@fontsource/<font>`, imported in `src/fonts.ts`). Otherwise copy only the needed `.woff2` files into
  `src/assets/fonts/<Font_Name>/` with the license, write `src/fonts-css/<font>.css` (`@font-face`,
  `font-display: swap`), import it in `src/fonts.ts`, and allow the folder in `.gitignore`.
- **Picker picture:** a small screenshot of the Stats page. Run `npm run theme-previews` for all of them, or
  `npm run theme-previews -- -g '<key>$'` for one. It needs `statly-backend` next to this folder.
- **Cursors: hand-draw two 32×32 SVGs** in `src/assets/themes/cursors/`: `<key>.svg` (arrow)
  and `<key>-pointer.svg` (a **pointing hand**, since hover must look like a hovered mouse; reuse
  the hand path from `mint-night-pointer.svg`). Make cursors **opaque with a dark outline**, because
  see-through cursors disappear over same-colored UI. Hotspots: arrow tip `3 2`, hand fingertip `12 2`.
- **Decorative art: hand-draw small SVGs** in `src/assets/themes/<key>/` if needed (frames,
  tags, textures). Use `border-image` 9-slice for frames so corners don't distort.

## 3. Wire it up (small edits)

| File | Change |
| --- | --- |
| `src/components/SidebarModal/uiThemes.ts` | add `{ key, label }` to `UI_THEMES`, `<key>: '<accent hex>'` to `THEME_ACCENT_COLORS` (forces the accent, dark mode, and the theme's own fonts), and the key to `LIGHT_THEMES` if it's a light theme. If you rename a theme, add the old key to `RENAMED_UI_THEMES`. `uiThemes.test.ts` checks the CSS and picture exist. |
| `src/components/SidebarModal/fontFamilies.ts` | add the new font(s) to `FONT_FAMILIES` and `FONT_USED_IN` |
| `src/themes/<key>.css` | the theme (see below). **Create this file before adding its import.** |
| `src/pages/+Wrapper.tsx` | `import '../themes/<key>.css';` |

`useFocusRecordCardColors.tsx` already gives every theme except Minimal a dark card fill with light text.
Only touch it for a light theme (Sunshine returns a cream fill).

**Order matters for the dev server:** create a new CSS/asset file *before* adding the `import`
that points to it (and remove imports *before* deleting files). Otherwise Vite caches a
"file not found" error and every route returns 500 until the file is touched.

## 4. Writing `src/themes/<key>.css`

Scope **every** rule to `[data-ui-theme='<key>']`. Copy the structure of an existing theme
(`blue-glass.css`, `charcoal-red.css` or `green-terminal.css` are good templates) and restyle it. Start with a header
comment describing the look and naming the fonts.

### Marker classes (already in the components; target these, don't add new markup)
- `.ui-theme-card`: Focus Record / Completed Tasks cards (also carry `bg-[var(--theme-color)]`!)
- `.bg-color-gray-600.rounded-lg.p-3`: Stats panels
- `.ui-theme-plate`: Stats summary strip / date pickers (`.py-2`, `.p-4`) and the **chosen
  Medal/Challenge panel** (`.mt-5.overflow-auto`, which is itself a scroll container)
- `.ui-theme-tile`: Medal / Challenge tiles (`button[role=radio]`, `aria-checked` when selected)
- `.ui-theme-sidebar`: main menu, Settings and Filter sidebars
- `.ui-theme-tooltip`, `.absolute.top-full.z-50.bg-color-gray-600` (dropdowns),
  `.bg-color-gray-600.border-color-gray-150.shadow-xl` (context menus / toasts)
- `dialog:not(.ui-theme-sidebar) > div:first-child:not(.ui-theme-bare)`: modal panels.
  `.ui-theme-bare` wrappers inside dialogs must be made invisible (no double frames).
- Buttons: selected = `.bg-[var(--theme-color)]`, unselected = `.bg-color-gray-300`
  (both `button` **and** `a`, because the Stats and Medals/Challenges tabs are links).
  Tabs: `nav[aria-label='Stats sections'] > *` and `[role='tablist'] [role='tab']`.

### Checklist of things every theme needs
- [ ] Root: accent/color variables, re-map `--color-gray-*`, `color-scheme`, `font-family`,
      `scrollbar-color`.
- [ ] Page background; make `.min-h-screen/.flex-1/.flex.justify-center.bg-color-gray-700`
      transparent and give `.sticky.bg-color-gray-700` an opaque-ish background.
- [ ] Titles (`h1`) and headings; square corners (`.rounded…` → 0, keep `rounded-full`).
- [ ] Cards, Stats panels, plates, tiles, modals, sidebars, popups, buttons, tabs, inputs,
      `hr` dividers, `::-webkit-scrollbar`, `::selection`, cursors.
- [ ] **Hover feedback on everything selectable** (the user expects it): unselected controls,
      tabs, menu rows, plain links / icon buttons. Exclude `.ui-theme-tile` from generic hover
      rules because tiles have their own hover.
- [ ] Chart "empty" areas tinted to the palette: `.apexcharts-heatmap-rect[fill='#2f2f2f' i]` and
      `.recharts-bar-background-rectangle` (CSS `fill` overrides the JS color).
- [ ] Loading skeletons inside cards (`.ui-theme-card .animate-pulse`) get a soft tint.
- [ ] Chosen Medal/Challenge panel: `overflow-x: hidden`, plus some padding if bordered.
- [ ] No page watermark/side labels unless the user wants them (they found them distracting).

## 5. Pitfalls we hit (avoid them)

- **Never `clip-path` a container that holds dropdowns** (cards, panels); it clips the ⋯ menus.
  Draw slants and frames with `::before`/`::after` or SVG backgrounds instead. `clip-path` is
  fine on buttons.
- **Stacking:** giving panel children `position: relative; z-index` traps open dropdowns
  under later content. Lift the child/panel that `:has(.absolute.top-full.z-50)` (see `red-halftone.css`).
- **`border` shorthand resets `border-image`**: use longhand `border-width/style/color` with
  `!important` when overriding Tailwind borders on elements that use `border-image`.
- **Decorations sticking out of a scroll container** (corner nodes, cut corners) cause a
  horizontal scrollbar or float mid-content. Keep them inside, or hide them on
  `.ui-theme-plate.overflow-auto`, or draw them on the wrapper via `:has(> .ui-theme-plate…)`.
- **Cards carry the theme-color class.** Any rule that styles `.bg-[var(--theme-color)]`
  (e.g. "dark text on accent fills") must add `:not(.ui-theme-card)`.
- **Readable colors:** don't put the accent on the same-colored background (yellow on yellow,
  red icons on a red sidebar, green icon on a green selected tag). Also re-color inline-styled
  accent icons (`[style*='rgb(…)']`) and `hover:text-[var(--theme-color)]` /
  `hover:border-[var(--theme-color)]` states, and text inside black "selection bands".
- **Casing:** only `text-transform: uppercase` where the look calls for it.
- **Font size / accessibility:** theme text must read at least as large as the site's default
  font at the same size. Measure in the browser (width of the same 16px line in the default vs.
  the theme font, and x-height) and set `font-size-adjust` on the theme root. Exclude display
  fonts that are already large (big caps titles). `src/index.css` makes form controls inherit
  it, keeps Material Symbols icons at `font-size-adjust: none`, and shrinks the medal "x" in
  themes. Very thin pixel fonts may also need a minimum size for 12–14px text (see `green-terminal.css`).
- **Light-mode themes:** add to `LIGHT_THEMES`; components read the *effective*
  `colorMode` from the theme context, so charts pick light-mode colors automatically.
- **Mobile:** check long tab/button rows don't overflow with wide fonts; wrap them only in that
  theme, not globally. Avoid backgrounds on 1px `<hr>`; use a 1px `border-top` with
  `border-image` (some mobile browsers don't paint it).

## 6. Verify

1. `npx tsc --noEmit`, and `curl -s -o /dev/null -w "%{http_code}" http://localhost:5173/focus-records`
   → 200.
2. Preview in the browser on Focus Records, Completed Tasks, Stats (all 3 tabs), Medals,
   Challenges, a sidebar, a modal and a dropdown. The user's saved theme may overwrite your
   preview: set `document.documentElement.dataset.uiTheme = '<key>'` again after the page
   loads (and set `--theme-color` for the preview).
3. Report honestly what you checked and what you didn't. Nothing is committed unless the
   user asks.
