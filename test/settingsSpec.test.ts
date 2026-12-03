import { clampInt, GRID_SPECS, gridStyle, listFilterFrom, MAX_NOTES, PANEL_SPECS, panelStyle, settingsFrom } from '../src/settingsSpec';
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
		expect(panelStyle(settingsFrom({}).panel)).toBe('--title-font-size: 12px; --date-font-size: 10px; --notebook-font-size: 10px');
		expect(panelStyle(settingsFrom({ panelTitleFontSizePx: 100, panelDateFontSizePx: 1, panelNotebookFontSizePx: 14 }).panel))
			.toBe('--title-font-size: 48px; --date-font-size: 8px; --notebook-font-size: 14px');
	});
});

describe('gridStyle', () => {
	test('CSS custom properties from the defaults', () => {
		const style = gridStyle(settingsFrom({}).grid);
		expect(style).toContain('--card-min-width: 300px');
		expect(style).toContain('--thumb-scale: 0.7');
		expect(style).toContain('--thumb-padding: 12px 16px');
		expect(style).toContain('--meta-opacity: 0.85');
		expect(style).toContain('--caption-line-height: 1.6');
	});
});

describe('setting texts', () => {
	test('every setting has a label and a description in English and Japanese', () => {
		const keys = ['maxNotes', 'filterMode', 'filterDays', 'dateDisplay', 'showTodos', ...PANEL_SPECS.map(s => s.key), ...GRID_SPECS.map(s => s.key)];
		expect(keys).toHaveLength(21);
		for (const locale of ['en', 'ja_JP']) {
			const s = stringsFor(locale);
			for (const key of keys) {
				expect(s.settingLabel[key]).toBeTruthy();
				expect(s.settingDescription[key]).toBeTruthy();
			}
		}
	});

	test('the default at the end of a description', () => {
		expect(stringsFor('en').defaultNumber('px', 300, 100, 800)).toBe('Default: 300 px (from 100 to 800).');
		expect(stringsFor('en').defaultNumber('chars', 3000, 500, 50000)).toBe('Default: 3,000 characters (from 500 to 50,000).');
	});
});
