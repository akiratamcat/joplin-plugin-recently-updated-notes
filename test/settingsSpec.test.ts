import { clampInt, colorValue, GRID_COLOR_SPECS, GRID_SPECS, gridStyle, listFilterFrom, MAX_NOTES, PANEL_COLOR_SPECS, PANEL_SPECS, panelStyle, settingsFrom } from '../src/settingsSpec';
import { stringsFor } from '../src/ui/i18n';

describe('clampInt', () => {
	test.each([
		[20, 20],
		[4, 5],
		[201, 200],
		[12.6, 13],
		['30', 30],
		['abc', 20],
		[null, 20],
		[undefined, 20],
		['', 20],
	])('%p -> %p', (value, expected) => {
		expect(clampInt(MAX_NOTES, value)).toBe(expected);
	});
});

describe('settingsFrom', () => {
	test('the toolbar button: on by default, off only for false', () => {
		expect(settingsFrom({}).showToolbarButton).toBe(true);
		expect(settingsFrom({ showToolbarButton: false }).showToolbarButton).toBe(false);
		expect(settingsFrom({ showToolbarButton: 'no' }).showToolbarButton).toBe(true);
	});

	test('defaults (requirements F-7, U-8)', () => {
		const s = settingsFrom({});
		expect(s.maxNotes).toBe(20);
		expect(s.filterMode).toBe('count');
		expect(s.filterDays).toBe(7);
		expect(s.dateDisplay).toBe('relative');
		expect(s.showTodos).toBe(true);
		expect(s.panel).toEqual({ panelTitleFontSizePx: 12, panelDateFontSizePx: 10, panelNotebookFontSizePx: 10 });
		expect(s.grid).toEqual({
			gridCardMinWidth: 300, gridGap: 12, gridThumbHeight: 240, gridThumbScale: 70,
			gridThumbPaddingY: 12, gridThumbPaddingX: 16, gridExcerptLines: 40, gridExcerptChars: 3000,
			gridTitleFontSizePx: 14, gridMetaFontSizePx: 13, gridMetaOpacity: 85,
			gridCaptionLineHeight: 160, gridCaptionPadding: 8,
		});
	});

	test('values from Joplin, out of range ones limited', () => {
		const s = settingsFrom({ maxNotes: 300, filterMode: 'days', filterDays: 0, dateDisplay: 'absolute', showTodos: false, gridThumbScale: 5 });
		expect(s.maxNotes).toBe(200);
		expect(s.filterMode).toBe('days');
		expect(s.filterDays).toBe(1);
		expect(s.dateDisplay).toBe('absolute');
		expect(s.showTodos).toBe(false);
		expect(s.grid.gridThumbScale).toBe(10);
	});

	test('unknown choices use the defaults', () => {
		const s = settingsFrom({ filterMode: 'other', dateDisplay: 42, showTodos: 'yes' });
		expect(s.filterMode).toBe('count');
		expect(s.dateDisplay).toBe('relative');
		expect(s.showTodos).toBe(true);
	});
});

describe('listFilterFrom', () => {
	const now = new Date(2026, 11, 2, 12, 0).getTime();

	test('the newest notes', () => {
		expect(listFilterFrom(settingsFrom({ maxNotes: 30 }), now)).toEqual({ limit: 30, days: null, sinceMs: null, showTodos: true });
	});

	test('within N days: the last N x 24 hours', () => {
		const f = listFilterFrom(settingsFrom({ filterMode: 'days', filterDays: 3, showTodos: false }), now);
		expect(f.days).toBe(3);
		expect(f.sinceMs).toBe(now - 3 * 24 * 60 * 60 * 1000);
		expect(f.limit).toBe(20);
		expect(f.showTodos).toBe(false);
	});
});

describe('panelStyle', () => {
	test('font sizes from the defaults, and out-of-range values clamped', () => {
		const d = settingsFrom({});
		expect(panelStyle(d.panel, d.panelColors)).toBe('--title-font-size: 12px; --date-font-size: 10px; --notebook-font-size: 10px'
			+ '; --panel-background-color: var(--joplin-background-color)'
			+ '; --current-background-color: var(--joplin-selected-color)'
			+ '; --hover-background-color: var(--joplin-background-color-hover3)');
		const s = settingsFrom({ panelTitleFontSizePx: 100, panelDateFontSizePx: 1, panelNotebookFontSizePx: 14 });
		expect(panelStyle(s.panel, s.panelColors)).toMatch(/^--title-font-size: 48px; --date-font-size: 8px; --notebook-font-size: 14px; /);
	});

	test('colors typed by the user', () => {
		const s = settingsFrom({ panelBackgroundColor: ' #f0f0f0 ', panelHoverBackgroundColor: '' });
		const style = panelStyle(s.panel, s.panelColors);
		expect(style).toContain('--panel-background-color: #f0f0f0');
		expect(style).toContain('--hover-background-color: var(--joplin-background-color-hover3)');
	});
});

describe('gridStyle', () => {
	test('CSS custom properties from the defaults', () => {
		const d = settingsFrom({});
		const style = gridStyle(d.grid, d.gridColors);
		expect(style).toContain('--card-min-width: 300px');
		expect(style).toContain('--thumb-scale: 0.7');
		expect(style).toContain('--thumb-padding: 12px 16px');
		expect(style).toContain('--meta-opacity: 0.85');
		expect(style).toContain('--caption-line-height: 1.6');
		expect(style).toContain('--grid-background-color: var(--joplin-background-color3)');
		expect(style).toContain('--card-border-color: var(--joplin-divider-color)');
		expect(style).toContain('--current-border-color: var(--joplin-color)');
	});
});

describe('colorValue', () => {
	const spec = GRID_COLOR_SPECS[1];

	test('a CSS color is kept, without the spaces around it', () => {
		expect(colorValue(spec, 'var(--joplin-selected-divider-color)')).toBe('var(--joplin-selected-divider-color)');
		expect(colorValue(spec, '  rgba(0, 0, 0, 0.5) ')).toBe('rgba(0, 0, 0, 0.5)');
		expect(colorValue(spec, '#888')).toBe('#888');
	});

	test('empty, not text or too long: the default', () => {
		for (const value of ['', '   ', null, undefined, 12, 'x'.repeat(201)]) {
			expect(colorValue(spec, value)).toBe('var(--joplin-divider-color)');
		}
	});

	test('characters that could add other CSS or leave the attribute: the default', () => {
		for (const value of ['red; display: none', 'red}', '{', 'red"', "red'", 'red<', 'red>', 'r\\65 d', 'red\nblue']) {
			expect(colorValue(spec, value)).toBe('var(--joplin-divider-color)');
		}
	});
});

describe('setting texts', () => {
	test('every setting has a label and a description in English and Japanese', () => {
		const keys = ['showToolbarButton', 'maxNotes', 'filterMode', 'filterDays', 'dateDisplay', 'showTodos', ...[...PANEL_SPECS, ...GRID_SPECS].map(s => s.key)];
		const colorKeys = [...PANEL_COLOR_SPECS, ...GRID_COLOR_SPECS].map(s => s.key);
		expect(keys.length + colorKeys.length).toBe(28);
		for (const locale of ['en', 'ja_JP']) {
			const s = stringsFor(locale);
			for (const key of [...keys, ...colorKeys]) expect(s.settingLabel[key]).toBeTruthy();
			for (const key of keys) expect(s.settingDescription[key]).toBeTruthy();
			// The color settings share one description.
			expect(s.colorDescription).toBeTruthy();
		}
	});

	test('the default at the end of a description', () => {
		expect(stringsFor('en').defaultNumber('px', 300, 100, 800)).toBe('Default: 300 px (from 100 to 800).');
		expect(stringsFor('en').defaultNumber('chars', 3000, 500, 50000)).toBe('Default: 3,000 characters (from 500 to 50,000).');
		expect(stringsFor('en').defaultColor('var(--joplin-color)')).toBe('Default: var(--joplin-color)');
	});
});
