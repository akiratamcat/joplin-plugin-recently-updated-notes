import joplin from 'api';
import { SettingItemType } from 'api/types';

// Prototype v0.1.4: the look of the grid, adjustable in Joplin's settings
// (Options > Recently Updated Notes > Show Advanced Settings), because how
// readable the grid is depends a lot on the person. Each description gives
// the default value.

export const SECTION = 'recentNotes';

export const MAX_NOTES_KEY = 'maxNotes';
const MAX_NOTES_DEFAULT = 20;
const MAX_NOTES_MIN = 5;
const MAX_NOTES_MAX = 50;

// v0.1.6: how the list is narrowed (requirements F-1, F-7): the newest notes
// up to the maximum number, or the notes updated within N days, also up to
// the maximum number.
export const FILTER_MODE_KEY = 'filterMode';
export const FILTER_DAYS_KEY = 'filterDays';
const FILTER_DAYS_DEFAULT = 7;
const FILTER_DAYS_MIN = 1;
const FILTER_DAYS_MAX = 365;
const DAY_MS = 24 * 60 * 60 * 1000;

export const LIST_SETTING_KEYS = [MAX_NOTES_KEY, FILTER_MODE_KEY, FILTER_DAYS_KEY];

export interface ListFilter {
	limit: number;
	// The number of days, or null for "the newest notes".
	days: number | null;
	// The oldest user_updated_time to show, or null.
	sinceMs: number | null;
}

export async function listFilter(): Promise<ListFilter> {
	const limit = await maxNotes();
	let mode = 'count';
	let days = FILTER_DAYS_DEFAULT;
	try {
		mode = String(await joplin.settings.value(FILTER_MODE_KEY));
		const n = Number(await joplin.settings.value(FILTER_DAYS_KEY));
		if (isFinite(n)) days = Math.min(FILTER_DAYS_MAX, Math.max(FILTER_DAYS_MIN, Math.round(n)));
	} catch (error) {
		// Use the defaults.
	}
	if (mode !== 'days') return { limit, days: null, sinceMs: null };
	// "Within N days": the last N x 24 hours from now.
	return { limit, days, sinceMs: Date.now() - days * DAY_MS };
}

export async function maxNotes(): Promise<number> {
	try {
		const n = Number(await joplin.settings.value(MAX_NOTES_KEY));
		if (isFinite(n)) return Math.min(MAX_NOTES_MAX, Math.max(MAX_NOTES_MIN, Math.round(n)));
	} catch (error) {
		// Use the default.
	}
	return MAX_NOTES_DEFAULT;
}

interface GridSettingDef {
	key: string;
	label: string;
	unit: string;
	description: string;
	value: number;
	minimum: number;
	maximum: number;
	step: number;
}

const DEFS: GridSettingDef[] = [
	{ key: 'gridCardMinWidth', label: 'グリッド：カードの最小の幅', unit: 'px', value: 300, minimum: 100, maximum: 800, step: 10,
		description: 'カードの幅の下限。この幅のカードが入るだけ列を並べ、余った幅はカードに分ける。小さくすると列が増える。' },
	{ key: 'gridGap', label: 'グリッド：カードの間隔', unit: 'px', value: 12, minimum: 0, maximum: 64, step: 1,
		description: 'カードとカードの間のすき間。' },
	{ key: 'gridThumbHeight', label: 'グリッド：サムネイルの高さ', unit: 'px', value: 240, minimum: 40, maximum: 800, step: 10,
		description: 'サムネイルの枠の高さ。入りきらない部分は下で切れる。' },
	{ key: 'gridThumbScale', label: 'グリッド：サムネイルの縮小率', unit: '%', value: 70, minimum: 10, maximum: 100, step: 5,
		description: 'ノートを描いてから縮める割合。ノートは「カードの幅 ÷ 縮小率」の幅で描かれる。大きくすると、枠の大きさは同じまま中身が大きく見え、1 行に入る文字は少なくなる。' },
	{ key: 'gridThumbPaddingY', label: 'グリッド：サムネイルの上下の余白', unit: 'px', value: 12, minimum: 0, maximum: 100, step: 1,
		description: 'サムネイルの中の上下の余白（縮める前の大きさ）。' },
	{ key: 'gridThumbPaddingX', label: 'グリッド：サムネイルの左右の余白', unit: 'px', value: 16, minimum: 0, maximum: 100, step: 1,
		description: 'サムネイルの中の左右の余白（縮める前の大きさ）。' },
	{ key: 'gridExcerptLines', label: 'グリッド：サムネイルに描く行数', unit: '行', value: 40, minimum: 5, maximum: 500, step: 5,
		description: 'サムネイルに描く本文の冒頭の行数の上限（Markdown のノート）。多くすると描画に時間がかかる。' },
	{ key: 'gridExcerptChars', label: 'グリッド：サムネイルに描く文字数', unit: '文字', value: 3000, minimum: 500, maximum: 50000, step: 500,
		description: 'サムネイルに描く本文の冒頭の文字数の上限。HTML 形式のノートは、この 2 倍まで。多くすると描画に時間がかかる。' },
	// v0.1.4: sizes in px (the user's choice), not relative to Joplin's font size.
	{ key: 'gridTitleFontSizePx', label: 'グリッド：ノート名の文字の大きさ', unit: 'px', value: 14, minimum: 8, maximum: 48, step: 1,
		description: 'カードの下のノート名の文字の大きさ。' },
	{ key: 'gridMetaFontSizePx', label: 'グリッド：更新日時とノートブック名の文字の大きさ', unit: 'px', value: 13, minimum: 8, maximum: 48, step: 1,
		description: 'カードの下の更新日時とノートブック名の文字の大きさ。' },
	{ key: 'gridMetaOpacity', label: 'グリッド：更新日時とノートブック名の濃さ', unit: '%', value: 85, minimum: 20, maximum: 100, step: 5,
		description: '100 で、ノート名と同じ濃さ。小さくすると薄くなる。' },
	{ key: 'gridCaptionLineHeight', label: 'グリッド：カードの下の文字の行の間隔', unit: '%', value: 160, minimum: 100, maximum: 300, step: 5,
		description: 'ノート名、更新日時、ノートブック名の 1 行が縦に占める幅（CSS の line-height）。文字の大きさに対する割合で、文字の大きさは変わらない。大きくすると行と行の間が広がる。' },
	{ key: 'gridCaptionPadding', label: 'グリッド：カードの下の文字のまわりの余白', unit: 'px', value: 8, minimum: 0, maximum: 40, step: 1,
		description: 'ノート名、更新日時、ノートブック名のまわりの余白。' },
];

export type GridSettings = Record<string, number>;

export const GRID_SETTING_KEYS = DEFS.map(d => d.key);

export async function registerSettings() {
	await joplin.settings.registerSection(SECTION, {
		label: 'Recently Updated Notes',
		iconName: 'fas fa-history',
		description: '[試作] グリッド表示の見た目の設定は「詳細設定を表示」の中にある。',
	});
	const items: Record<string, any> = {};
	for (const def of DEFS) {
		items[def.key] = {
			value: def.value,
			type: SettingItemType.Int,
			section: SECTION,
			public: true,
			advanced: true,
			label: `${def.label}（${def.unit}）`,
			description: `${def.description}初期値：${def.value} ${def.unit}（${def.minimum}〜${def.maximum}）`,
			minimum: def.minimum,
			maximum: def.maximum,
			step: def.step,
		};
	}
	// v0.1.5: the number of notes, a basic (not advanced) setting shared by the
	// panel's list and the grid (requirements F-1, F-7, F-8).
	items[MAX_NOTES_KEY] = {
		value: MAX_NOTES_DEFAULT,
		type: SettingItemType.Int,
		section: SECTION,
		public: true,
		advanced: false,
		label: '最大表示件数（件）',
		description: `パネルの一覧とグリッドに表示するノートの数の上限。初期値：${MAX_NOTES_DEFAULT} 件（${MAX_NOTES_MIN}〜${MAX_NOTES_MAX}）`,
		minimum: MAX_NOTES_MIN,
		maximum: MAX_NOTES_MAX,
		step: 1,
	};
	items[FILTER_MODE_KEY] = {
		value: 'count',
		type: SettingItemType.String,
		isEnum: true,
		options: {
			count: '新しい順に最大表示件数まで',
			days: '更新日時が指定した日数以内（最大表示件数まで）',
		},
		section: SECTION,
		public: true,
		advanced: false,
		label: '絞り込み方',
		description: 'パネルの一覧とグリッドに出すノートの選び方。どちらでも、最大表示件数を超えない。初期値：新しい順に最大表示件数まで',
	};
	items[FILTER_DAYS_KEY] = {
		value: FILTER_DAYS_DEFAULT,
		type: SettingItemType.Int,
		section: SECTION,
		public: true,
		advanced: false,
		label: '日数（日）',
		description: `絞り込み方が「更新日時が指定した日数以内」のときに使う。いまから N × 24 時間以内に更新したノートを出す。初期値：${FILTER_DAYS_DEFAULT} 日（${FILTER_DAYS_MIN}〜${FILTER_DAYS_MAX}）`,
		minimum: FILTER_DAYS_MIN,
		maximum: FILTER_DAYS_MAX,
		step: 1,
	};
	await joplin.settings.registerSettings(items);
}

function clamp(def: GridSettingDef, value: any): number {
	const n = typeof value === 'number' ? value : Number(value);
	if (!isFinite(n)) return def.value;
	return Math.min(def.maximum, Math.max(def.minimum, Math.round(n)));
}

export async function gridSettings(): Promise<GridSettings> {
	let values: Record<string, any> = {};
	try {
		values = await joplin.settings.values(GRID_SETTING_KEYS);
	} catch (error) {
		// Use the defaults.
	}
	const result: GridSettings = {};
	for (const def of DEFS) result[def.key] = clamp(def, values[def.key]);
	return result;
}

// CSS custom properties for grid.css, set on the grid's root element.
export function gridStyle(s: GridSettings): string {
	return [
		`--card-min-width: ${s.gridCardMinWidth}px`,
		`--grid-gap: ${s.gridGap}px`,
		`--thumb-height: ${s.gridThumbHeight}px`,
		`--thumb-scale: ${s.gridThumbScale / 100}`,
		`--thumb-padding: ${s.gridThumbPaddingY}px ${s.gridThumbPaddingX}px`,
		`--title-font-size: ${s.gridTitleFontSizePx}px`,
		`--meta-font-size: ${s.gridMetaFontSizePx}px`,
		`--meta-opacity: ${s.gridMetaOpacity / 100}`,
		`--caption-line-height: ${s.gridCaptionLineHeight / 100}`,
		`--caption-padding: ${s.gridCaptionPadding}px`,
	].join('; ');
}
