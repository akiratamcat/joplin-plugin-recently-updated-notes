import joplin from 'api';
import { SettingItemType } from 'api/types';
import {
	ColorSpec, DATE_DISPLAY_DEFAULT, DATE_DISPLAY_KEY, FILTER_DAYS, FILTER_MODE_DEFAULT, FILTER_MODE_KEY, GRID_COLOR_KEYS, GRID_COLOR_SPECS,
	GRID_KEYS, GRID_SPECS, IntSpec, SHOW_TOOLBAR_BUTTON_DEFAULT, SHOW_TOOLBAR_BUTTON_KEY, LIST_KEYS, PANEL_COLOR_KEYS, PANEL_COLOR_SPECS, PANEL_KEYS, PANEL_SPECS, ListFilter, listFilterFrom, MAX_NOTES, SECTION, Settings, settingsFrom, SHOW_TODOS_DEFAULT, SHOW_TODOS_KEY,
} from './settingsSpec';
import { DateTimeFormat } from './ui/dateFormat';
import { Strings, stringsFor, ValueUnit } from './ui/i18n';

// Registers and reads the plugin's settings (design section 3) in Joplin's
// options: the basic settings, and the font sizes of the panel and the look of
// the grid under "Show Advanced Settings" (the panel first, each with its
// colors last: Joplin lists the settings in the order they are registered). Each description ends with the default value (U-22).

export { GRID_COLOR_KEYS, GRID_KEYS, LIST_KEYS, PANEL_COLOR_KEYS, PANEL_KEYS };

// A description followed by its default. No space after a full-width period
// (Japanese, Chinese).
function withDefault(description: string, defaultText: string): string {
	return /[。．]$/.test(description) ? `${description}${defaultText}` : `${description} ${defaultText}`;
}

function intItem(spec: IntSpec, strings: Strings, unit: ValueUnit, advanced: boolean) {
	return {
		value: spec.value,
		type: SettingItemType.Int,
		section: SECTION,
		public: true,
		advanced,
		label: strings.settingLabel[spec.key],
		description: withDefault(strings.settingDescription[spec.key], strings.defaultNumber(unit, spec.value, spec.minimum, spec.maximum)),
		minimum: spec.minimum,
		maximum: spec.maximum,
		step: spec.step,
	};
}

// A color setting (U-27): free text, one description for all of them.
function colorItem(spec: ColorSpec, strings: Strings) {
	return {
		value: spec.value,
		type: SettingItemType.String,
		section: SECTION,
		public: true,
		advanced: true,
		label: strings.settingLabel[spec.key],
		description: withDefault(strings.colorDescription, strings.defaultColor(spec.value)),
	};
}

export async function registerSettings(strings: Strings) {
	await joplin.settings.registerSection(SECTION, {
		label: strings.pluginName,
		iconName: 'fas fa-history',
		description: strings.settingsSectionDescription,
	});
	const filterChoices = { count: strings.filterModeCount, days: strings.filterModeDays };
	const dateChoices = { relative: strings.dateDisplayRelative, absolute: strings.dateDisplayAbsolute };
	const items: Record<string, any> = {
		// First (U-28). Joplin lists the settings in the order they are registered.
		[SHOW_TOOLBAR_BUTTON_KEY]: {
			value: SHOW_TOOLBAR_BUTTON_DEFAULT,
			type: SettingItemType.Bool,
			section: SECTION,
			public: true,
			advanced: false,
			label: strings.settingLabel[SHOW_TOOLBAR_BUTTON_KEY],
			description: withDefault(strings.settingDescription[SHOW_TOOLBAR_BUTTON_KEY], strings.defaultChoice(strings.on)),
		},
		[MAX_NOTES.key]: intItem(MAX_NOTES, strings, 'notes', false),
		[FILTER_MODE_KEY]: {
			value: FILTER_MODE_DEFAULT,
			type: SettingItemType.String,
			isEnum: true,
			options: filterChoices,
			section: SECTION,
			public: true,
			advanced: false,
			label: strings.settingLabel[FILTER_MODE_KEY],
			description: withDefault(strings.settingDescription[FILTER_MODE_KEY], strings.defaultChoice(filterChoices[FILTER_MODE_DEFAULT])),
		},
		[FILTER_DAYS.key]: intItem(FILTER_DAYS, strings, 'days', false),
		[DATE_DISPLAY_KEY]: {
			value: DATE_DISPLAY_DEFAULT,
			type: SettingItemType.String,
			isEnum: true,
			options: dateChoices,
			section: SECTION,
			public: true,
			advanced: false,
			label: strings.settingLabel[DATE_DISPLAY_KEY],
			description: withDefault(strings.settingDescription[DATE_DISPLAY_KEY], strings.defaultChoice(dateChoices[DATE_DISPLAY_DEFAULT])),
		},
		[SHOW_TODOS_KEY]: {
			value: SHOW_TODOS_DEFAULT,
			type: SettingItemType.Bool,
			section: SECTION,
			public: true,
			advanced: false,
			label: strings.settingLabel[SHOW_TODOS_KEY],
			description: withDefault(strings.settingDescription[SHOW_TODOS_KEY], strings.defaultChoice(strings.on)),
		},
	};
	for (const spec of PANEL_SPECS) {
		items[spec.key] = intItem(spec, strings, spec.unit, true);
	}
	for (const spec of PANEL_COLOR_SPECS) {
		items[spec.key] = colorItem(spec, strings);
	}
	for (const spec of GRID_SPECS) {
		items[spec.key] = intItem(spec, strings, spec.unit, true);
	}
	for (const spec of GRID_COLOR_SPECS) {
		items[spec.key] = colorItem(spec, strings);
	}
	await joplin.settings.registerSettings(items);
}

const ALL_KEYS = [SHOW_TOOLBAR_BUTTON_KEY, ...LIST_KEYS, ...PANEL_KEYS, ...PANEL_COLOR_KEYS, ...GRID_KEYS, ...GRID_COLOR_KEYS];

export async function readSettings(): Promise<Settings> {
	let raw: Record<string, unknown> = {};
	try {
		raw = await joplin.settings.values(ALL_KEYS);
	} catch (error) {
		// Use the defaults.
	}
	return settingsFrom(raw);
}

export async function readListFilter(): Promise<ListFilter> {
	return listFilterFrom(await readSettings(), Date.now());
}

// The UI strings for Joplin's current language (its `locale` setting).
export async function loadStrings(): Promise<Strings> {
	let locale = '';
	try {
		locale = String(await joplin.settings.globalValue('locale') || '');
	} catch (error) {
		// English.
	}
	return stringsFor(locale);
}

// Joplin's "Date format" and "Time format" (Options > General), read again for
// every drawing; null when they cannot be read (requirements F-4).
export async function readDateTimeFormat(): Promise<DateTimeFormat> {
	const read = async (key: string) => {
		try {
			const value = await joplin.settings.globalValue(key);
			return typeof value === 'string' && value ? value : null;
		} catch (error) {
			return null;
		}
	};
	const [date, time] = await Promise.all([read('dateFormat'), read('timeFormat')]);
	return { date, time };
}
