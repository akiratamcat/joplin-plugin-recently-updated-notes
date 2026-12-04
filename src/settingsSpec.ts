// The plugin's settings (design section 3): keys, defaults, ranges, and the
// pure parts of reading them (range limits, the list filter, the grid's CSS
// variables). This file does not use the Joplin API, so that it can be tested
// with jest; src/settings.ts registers and reads the settings.
// The keys are the same as in the prototype (v0.1.4 to v0.1.8), so values
// changed while trying the prototype are kept.

export const SECTION = 'recentNotes';

export interface IntSpec {
	key: string;
	value: number;
	minimum: number;
	maximum: number;
	step: number;
}

// Basic settings (requirements F-7, defaults U-8). Up to 200 notes (U-25).
// First of all: whether the note toolbar has the grid button (U-28). Read only
// when the plugin starts: Joplin has no way to remove a plugin's button.
export const SHOW_TOOLBAR_BUTTON_KEY = 'showToolbarButton';
export const SHOW_TOOLBAR_BUTTON_DEFAULT = true;
export const MAX_NOTES: IntSpec = { key: 'maxNotes', value: 20, minimum: 5, maximum: 200, step: 1 };
export const FILTER_MODE_KEY = 'filterMode';
export const FILTER_DAYS: IntSpec = { key: 'filterDays', value: 7, minimum: 1, maximum: 365, step: 1 };
export const DATE_DISPLAY_KEY = 'dateDisplay';
export const SHOW_TODOS_KEY = 'showTodos';

export type FilterMode = 'count' | 'days';
export type DateDisplay = 'relative' | 'absolute';

export const FILTER_MODE_DEFAULT: FilterMode = 'count';
export const DATE_DISPLAY_DEFAULT: DateDisplay = 'relative';
export const SHOW_TODOS_DEFAULT = true;

// Advanced settings: the font sizes of the panel (U-24), shown first. The
// defaults keep the look the panel had before: Joplin's font size (12 px)
// for the title, 0.85 of it (about 10 px) for the date and the notebook.
export interface PanelSpec extends IntSpec {
	unit: 'px';
}

export const PANEL_SPECS: PanelSpec[] = [
	{ key: 'panelTitleFontSizePx', unit: 'px', value: 12, minimum: 8, maximum: 48, step: 1 },
	{ key: 'panelDateFontSizePx', unit: 'px', value: 10, minimum: 8, maximum: 48, step: 1 },
	{ key: 'panelNotebookFontSizePx', unit: 'px', value: 10, minimum: 8, maximum: 48, step: 1 },
];

export const PANEL_KEYS = PANEL_SPECS.map(s => s.key);

// Advanced settings: colors (U-27). A value is a CSS color, usually one of
// Joplin's theme colors such as var(--joplin-color). The defaults are the
// colors used before (v0.7.0), except the grid's background: the background
// of Joplin's options (var(--joplin-background-color3)), so that the cards
// stand out. `cssVar` is the CSS custom property set on the root element.
export interface ColorSpec {
	key: string;
	value: string;
	cssVar: string;
}

export const PANEL_COLOR_SPECS: ColorSpec[] = [
	{ key: 'panelBackgroundColor', value: 'var(--joplin-background-color)', cssVar: '--panel-background-color' },
	{ key: 'panelCurrentBackgroundColor', value: 'var(--joplin-selected-color)', cssVar: '--current-background-color' },
	{ key: 'panelHoverBackgroundColor', value: 'var(--joplin-background-color-hover3)', cssVar: '--hover-background-color' },
];

export const PANEL_COLOR_KEYS = PANEL_COLOR_SPECS.map(s => s.key);

// Advanced settings: the look of the grid (U-22). Defaults as tuned by the
// user in the prototype (requirements F-7, 2026-12-02).
export type GridUnit = 'px' | 'percent' | 'lines' | 'chars';

export interface GridSpec extends IntSpec {
	unit: GridUnit;
}

export const GRID_SPECS: GridSpec[] = [
	{ key: 'gridCardMinWidth', unit: 'px', value: 300, minimum: 100, maximum: 800, step: 10 },
	{ key: 'gridGap', unit: 'px', value: 12, minimum: 0, maximum: 64, step: 1 },
	{ key: 'gridThumbHeight', unit: 'px', value: 240, minimum: 40, maximum: 800, step: 10 },
	{ key: 'gridThumbScale', unit: 'percent', value: 70, minimum: 10, maximum: 100, step: 5 },
	{ key: 'gridThumbPaddingY', unit: 'px', value: 12, minimum: 0, maximum: 100, step: 1 },
	{ key: 'gridThumbPaddingX', unit: 'px', value: 16, minimum: 0, maximum: 100, step: 1 },
	{ key: 'gridExcerptLines', unit: 'lines', value: 40, minimum: 5, maximum: 500, step: 5 },
	{ key: 'gridExcerptChars', unit: 'chars', value: 3000, minimum: 500, maximum: 50000, step: 500 },
	{ key: 'gridTitleFontSizePx', unit: 'px', value: 14, minimum: 8, maximum: 48, step: 1 },
	{ key: 'gridMetaFontSizePx', unit: 'px', value: 13, minimum: 8, maximum: 48, step: 1 },
	{ key: 'gridMetaOpacity', unit: 'percent', value: 85, minimum: 20, maximum: 100, step: 5 },
	{ key: 'gridCaptionLineHeight', unit: 'percent', value: 160, minimum: 100, maximum: 300, step: 5 },
	{ key: 'gridCaptionPadding', unit: 'px', value: 8, minimum: 0, maximum: 40, step: 1 },
];

export const GRID_KEYS = GRID_SPECS.map(s => s.key);

export const GRID_COLOR_SPECS: ColorSpec[] = [
	{ key: 'gridBackgroundColor', value: 'var(--joplin-background-color3)', cssVar: '--grid-background-color' },
	{ key: 'gridCardBorderColor', value: 'var(--joplin-divider-color)', cssVar: '--card-border-color' },
	{ key: 'gridCurrentBorderColor', value: 'var(--joplin-color)', cssVar: '--current-border-color' },
];

export const GRID_COLOR_KEYS = GRID_COLOR_SPECS.map(s => s.key);
// Settings that change which notes are listed or how they are shown.
export const LIST_KEYS = [MAX_NOTES.key, FILTER_MODE_KEY, FILTER_DAYS.key, DATE_DISPLAY_KEY, SHOW_TODOS_KEY];
// Grid settings that change the thumbnails' content (the rest only change CSS).
export const EXCERPT_KEYS = ['gridExcerptLines', 'gridExcerptChars'];

export type GridValues = Record<string, number>;
export type PanelValues = Record<string, number>;
export type ColorValues = Record<string, string>;

export interface Settings {
	showToolbarButton: boolean;
	maxNotes: number;
	filterMode: FilterMode;
	filterDays: number;
	dateDisplay: DateDisplay;
	showTodos: boolean;
	panel: PanelValues;
	panelColors: ColorValues;
	grid: GridValues;
	gridColors: ColorValues;
}

// A value out of range (or not a number) becomes the nearest limit (or the default).
export function clampInt(spec: IntSpec, value: unknown): number {
	const n = typeof value === 'number' ? value : Number(value);
	if (value === null || value === undefined || value === '' || !isFinite(n)) return spec.value;
	return Math.min(spec.maximum, Math.max(spec.minimum, Math.round(n)));
}

// The longest color value used; longer ones are taken as mistakes.
const MAX_COLOR_LENGTH = 200;

// A color value as typed by the user, or the default when it is empty, too
// long or has characters that could add other CSS or leave the style
// attribute (U-27). A value that is not a color is not caught here: the
// browser ignores it (the frame then takes the text color, the background
// becomes transparent).
export function colorValue(spec: ColorSpec, value: unknown): string {
	const text = typeof value === 'string' ? value.trim() : '';
	if (!text || text.length > MAX_COLOR_LENGTH || /[;{}<>"'\\\n\r]/.test(text)) return spec.value;
	return text;
}

function colorsFrom(specs: ColorSpec[], raw: Record<string, unknown>): ColorValues {
	const colors: ColorValues = {};
	for (const spec of specs) colors[spec.key] = colorValue(spec, raw[spec.key]);
	return colors;
}

function colorStyle(specs: ColorSpec[], colors: ColorValues): string[] {
	return specs.map(spec => `${spec.cssVar}: ${colors[spec.key] || spec.value}`);
}

// The settings from raw values (as read from Joplin; missing ones use the defaults).
export function settingsFrom(raw: Record<string, unknown>): Settings {
	const panel: PanelValues = {};
	for (const spec of PANEL_SPECS) panel[spec.key] = clampInt(spec, raw[spec.key]);
	const grid: GridValues = {};
	for (const spec of GRID_SPECS) grid[spec.key] = clampInt(spec, raw[spec.key]);
	return {
		showToolbarButton: typeof raw[SHOW_TOOLBAR_BUTTON_KEY] === 'boolean' ? raw[SHOW_TOOLBAR_BUTTON_KEY] as boolean : SHOW_TOOLBAR_BUTTON_DEFAULT,
		maxNotes: clampInt(MAX_NOTES, raw[MAX_NOTES.key]),
		filterMode: raw[FILTER_MODE_KEY] === 'days' ? 'days' : raw[FILTER_MODE_KEY] === 'count' ? 'count' : FILTER_MODE_DEFAULT,
		filterDays: clampInt(FILTER_DAYS, raw[FILTER_DAYS.key]),
		dateDisplay: raw[DATE_DISPLAY_KEY] === 'absolute' ? 'absolute' : raw[DATE_DISPLAY_KEY] === 'relative' ? 'relative' : DATE_DISPLAY_DEFAULT,
		showTodos: typeof raw[SHOW_TODOS_KEY] === 'boolean' ? raw[SHOW_TODOS_KEY] as boolean : SHOW_TODOS_DEFAULT,
		panel,
		panelColors: colorsFrom(PANEL_COLOR_SPECS, raw),
		grid,
		gridColors: colorsFrom(GRID_COLOR_SPECS, raw),
	};
}

export interface ListFilter {
	limit: number;
	// The number of days, or null for "the newest notes".
	days: number | null;
	// The oldest user_updated_time to show, or null.
	sinceMs: number | null;
	showTodos: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Which notes to list (requirements F-1, F-2, U-23). "Within N days" is the
// last N x 24 hours from `now`.
export function listFilterFrom(settings: Settings, now: number): ListFilter {
	const days = settings.filterMode === 'days' ? settings.filterDays : null;
	return {
		limit: settings.maxNotes,
		days,
		sinceMs: days === null ? null : now - days * DAY_MS,
		showTodos: settings.showTodos,
	};
}

// CSS custom properties for panel.css, set on the panel's root element.
export function panelStyle(p: PanelValues, colors: ColorValues): string {
	return [
		`--title-font-size: ${p.panelTitleFontSizePx}px`,
		`--date-font-size: ${p.panelDateFontSizePx}px`,
		`--notebook-font-size: ${p.panelNotebookFontSizePx}px`,
		...colorStyle(PANEL_COLOR_SPECS, colors),
	].join('; ');
}

// CSS custom properties for grid.css, set on the grid's root element.
export function gridStyle(g: GridValues, colors: ColorValues): string {
	return [
		`--card-min-width: ${g.gridCardMinWidth}px`,
		`--grid-gap: ${g.gridGap}px`,
		`--thumb-height: ${g.gridThumbHeight}px`,
		`--thumb-scale: ${g.gridThumbScale / 100}`,
		`--thumb-padding: ${g.gridThumbPaddingY}px ${g.gridThumbPaddingX}px`,
		`--title-font-size: ${g.gridTitleFontSizePx}px`,
		`--meta-font-size: ${g.gridMetaFontSizePx}px`,
		`--meta-opacity: ${g.gridMetaOpacity / 100}`,
		`--caption-line-height: ${g.gridCaptionLineHeight / 100}`,
		`--caption-padding: ${g.gridCaptionPadding}px`,
		...colorStyle(GRID_COLOR_SPECS, colors),
	].join('; ');
}
