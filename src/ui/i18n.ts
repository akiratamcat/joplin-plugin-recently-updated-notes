// UI strings (design section 2.4). The texts are English in the source and
// are translated with gettext: locales/<locale>.po, compiled into
// src/i18n/catalog/catalogs.json (npm run i18n:compile). The language follows
// Joplin's `locale` setting; untranslated texts and unsupported languages stay
// in English. To change a text: edit it here, run npm run i18n:extract, then
// translate the new entries in every locales/*.po file.
// Same approach as Note History Diff (by the same author). This file does not
// use the Joplin API, so that it can be tested with jest.

import catalogs from '../i18n/catalog/catalogs.json';
import { Catalog, resolveLocale, Translator } from '../i18n/gettext';

export type ValueUnit = 'px' | 'percent' | 'lines' | 'chars' | 'notes' | 'days';

export interface Strings {
	// Locale of the translation, e.g. "en", "ja", "pt_BR".
	locale: string;
	// BCP 47 tag for number and date formatting, e.g. "pt-BR"; undefined for English.
	numberLocale: string | undefined;
	pluginName: string;
	showGridCommand: string;
	togglePanelCommand: string;
	refresh: string;
	close: string;
	// Title of a note without a title (design D-2).
	untitled: string;
	// Relative date under a minute (design section 4.5).
	justNow: string;
	// The list panel (design section 2.1).
	panelHeading: string;
	// The list was cut at the maximum number of notes.
	moreNotes: (limit: number) => string;
	moreNotesWithinDays: (days: number, limit: number) => string;
	noNotes: string;
	noNotesWithinDays: (days: number) => string;
	// The grid (design section 2.2): an empty note's thumbnail (D-4).
	noBody: string;
	loading: string;
	gridFailed: (error: string) => string;
	// Why the grid was not shown (design section 2.3).
	gridNeedsNote: string;
	gridMainWindowOnly: string;
	gridNotReady: string;
	// Settings (design section 3).
	settingsSectionDescription: string;
	// Label and description (without the default) of each setting, by key.
	settingLabel: Record<string, string>;
	settingDescription: Record<string, string>;
	filterModeCount: string;
	filterModeDays: string;
	dateDisplayRelative: string;
	dateDisplayAbsolute: string;
	on: string;
	defaultNumber: (unit: ValueUnit, value: number, min: number, max: number) => string;
	defaultChoice: (choice: string) => string;
	colorDescription: string;
	defaultColor: (value: string) => string;
}

export function stringsFor(joplinLocale: string | null | undefined): Strings {
	const locale = resolveLocale(joplinLocale || '');
	const t = new Translator(locale, (catalogs as Record<string, Catalog>)[locale] || null);
	const numberLocale = locale === 'en' ? undefined : locale.replace('_', '-');
	const number = (n: number) => n.toLocaleString(numberLocale || 'en');
	return {
		locale,
		numberLocale,
		// The plugin's name is not translated.
		pluginName: 'Recently Updated Notes',
		// TRANSLATORS: Command (menu item, toolbar button): shows the notes as cards with thumbnails in the editor area.
		showGridCommand: t._('Show recently updated notes as a grid'),
		// TRANSLATORS: Command (menu item): shows or hides the panel with the list of notes.
		togglePanelCommand: t._('Toggle the recently updated notes panel'),
		refresh: t._('Refresh'),
		close: t._('Close'),
		// TRANSLATORS: Shown instead of the title of a note that has no title.
		untitled: t._('(Untitled)'),
		// TRANSLATORS: Date of a note updated less than a minute ago (other dates are e.g. "5 minutes ago").
		justNow: t._('Just now'),
		// TRANSLATORS: Heading of the panel with the list of notes.
		panelHeading: t._('Recently updated notes'),
		// TRANSLATORS: Under the list when it was cut. {limit} is the setting "Maximum number of notes".
		moreNotes: limit => t._('There are more notes (the list stops at the maximum number of notes, {limit}).', { limit: number(limit) }),
		// TRANSLATORS: Under the list when it was cut. {count} is the setting "Number of days"; {limit} is the setting "Maximum number of notes".
		moreNotesWithinDays: (days, limit) => t.ngettext('There are more notes updated within {count} day (the list stops at the maximum number of notes, {limit}).', 'There are more notes updated within {count} days (the list stops at the maximum number of notes, {limit}).', days, { count: number(days), limit: number(limit) }),
		// TRANSLATORS: Shown instead of the list when there is no note.
		noNotes: t._('No notes.'),
		// TRANSLATORS: Shown instead of the list when no note was updated within the number of days ({count}, the setting "Number of days").
		noNotesWithinDays: days => t.ngettext('No notes were updated within {count} day.', 'No notes were updated within {count} days.', days, { count: number(days) }),
		// TRANSLATORS: Shown in the thumbnail of a note whose body is empty.
		noBody: t._('(No content)'),
		// TRANSLATORS: Shown in the grid while it is being drawn.
		loading: t._('Loading…'),
		// TRANSLATORS: Shown in the grid when the notes could not be read. {error} is the error message (English).
		gridFailed: error => t._('The notes could not be shown: {error}', { error }),
		// TRANSLATORS: Message when the grid is asked for while no note is selected (for example in an empty notebook). The grid is shown in place of a note's editor.
		gridNeedsNote: t._('Select a note first, then show the grid.'),
		// TRANSLATORS: Message when the grid is asked for from a note opened in a separate window.
		gridMainWindowOnly: t._('The grid can only be shown in the main window.'),
		// TRANSLATORS: Message when the grid is asked for just after Joplin started, before it is ready.
		gridNotReady: t._('The grid is not ready yet. Wait a moment and try again.'),

		// TRANSLATORS: Description of the plugin's section in Joplin's options. "Show Advanced Settings" is the button of Joplin's options; use the same words as Joplin in your language.
		settingsSectionDescription: t._('The settings for the font sizes of the panel and the look of the grid are under "Show Advanced Settings".'),
		settingLabel: {
			// TRANSLATORS: Setting: whether the button that shows the grid is on the toolbar above the note.
			showToolbarButton: t._('Show the grid button on the note toolbar'),
			maxNotes: t._('Maximum number of notes'),
			// TRANSLATORS: Setting: how the notes to show are chosen (the newest ones, or the ones updated within some days).
			filterMode: t._('Notes to show'),
			filterDays: t._('Number of days'),
			// TRANSLATORS: Setting: show dates as "5 minutes ago" or as a date and time.
			dateDisplay: t._('Date display'),
			showTodos: t._('Show to-dos'),
			// TRANSLATORS: The panel settings start with "Panel:" so that they are easy to find among the advanced settings.
			panelTitleFontSizePx: t._('Panel: font size of the note title (px)'),
			panelDateFontSizePx: t._('Panel: font size of the date (px)'),
			panelNotebookFontSizePx: t._('Panel: font size of the notebook (px)'),
			// TRANSLATORS: The grid settings start with "Grid:" so that they are easy to find among the advanced settings.
			gridCardMinWidth: t._('Grid: minimum card width (px)'),
			gridGap: t._('Grid: space between cards (px)'),
			gridThumbHeight: t._('Grid: thumbnail height (px)'),
			gridThumbScale: t._('Grid: thumbnail scale (%)'),
			gridThumbPaddingY: t._('Grid: thumbnail padding at the top and bottom (px)'),
			gridThumbPaddingX: t._('Grid: thumbnail padding on the left and right (px)'),
			gridExcerptLines: t._('Grid: lines drawn in a thumbnail'),
			gridExcerptChars: t._('Grid: characters drawn in a thumbnail'),
			// TRANSLATORS: The text under each thumbnail: the note title, then the date and the notebook name.
			gridTitleFontSizePx: t._('Grid: font size of the note title (px)'),
			gridMetaFontSizePx: t._('Grid: font size of the date and notebook (px)'),
			gridMetaOpacity: t._('Grid: strength of the date and notebook (%)'),
			gridCaptionLineHeight: t._('Grid: line spacing of the text under the thumbnail (%)'),
			gridCaptionPadding: t._('Grid: padding around the text under the thumbnail (px)'),
			panelBackgroundColor: t._('Panel: background color'),
			// TRANSLATORS: Setting: the background of the row of the note open in the editor.
			panelCurrentBackgroundColor: t._('Panel: background color of the note shown now'),
			// TRANSLATORS: Setting: the background of the row the mouse pointer is over.
			panelHoverBackgroundColor: t._('Panel: background color under the mouse pointer'),
			gridBackgroundColor: t._('Grid: background color'),
			// TRANSLATORS: Setting: the color of the line around each card (a note) in the grid.
			gridCardBorderColor: t._('Grid: frame color of the cards'),
			// TRANSLATORS: Setting: the color of the line around the card of the note open in the editor.
			gridCurrentBorderColor: t._('Grid: frame color of the note shown now'),
		},
		settingDescription: {
			showToolbarButton: t._('Without the button, the grid can still be shown from the Tools menu and with Joplin\'s button that toggles the editors. Restart Joplin to apply a change.'),
			maxNotes: t._('The most notes shown in the panel\'s list and in the grid.'),
			filterMode: t._('Either way, no more notes than the maximum number are shown.'),
			filterDays: t._('Used when notes updated within a number of days are shown: the notes updated in the last N × 24 hours.'),
			dateDisplay: t._('Dates and times follow the formats set in the General section of Joplin\'s options.'),
			showTodos: t._('Show to-dos in the list and in the grid, both open and completed ones.'),
			panelTitleFontSizePx: t._('The size of the note title in the panel\'s list.'),
			panelDateFontSizePx: t._('The size of the date in the panel\'s list.'),
			panelNotebookFontSizePx: t._('The size of the notebook name in the panel\'s list.'),
			gridCardMinWidth: t._('The narrowest a card can be. As many columns as fit at this width are shown, and the remaining width is shared by the cards. A smaller value gives more columns.'),
			gridGap: t._('The gap between the cards.'),
			gridThumbHeight: t._('The height of the thumbnail frame. What does not fit is cut off at the bottom.'),
			gridThumbScale: t._('How much the note is shrunk after it is drawn. The note is drawn at the card width divided by this scale. A larger value shows the content larger in the same frame, with fewer characters per line.'),
			gridThumbPaddingY: t._('The space inside the thumbnail above and below the note, before it is shrunk.'),
			gridThumbPaddingX: t._('The space inside the thumbnail on the left and right of the note, before it is shrunk.'),
			gridExcerptLines: t._('The most lines from the start of the note drawn in a thumbnail (Markdown notes). More lines take longer to draw.'),
			gridExcerptChars: t._('The most characters from the start of the note drawn in a thumbnail. HTML notes get up to twice as many. More characters take longer to draw.'),
			gridTitleFontSizePx: t._('The size of the note title under the thumbnail.'),
			gridMetaFontSizePx: t._('The size of the date and the notebook name under the thumbnail.'),
			gridMetaOpacity: t._('100 is as strong as the note title. A smaller value is fainter.'),
			gridCaptionLineHeight: t._('The height of each line (CSS line-height), relative to the font size. The font size does not change: a larger value adds space between the lines.'),
			gridCaptionPadding: t._('The space around the note title, the date and the notebook name.'),
		},
		// TRANSLATORS: Description of every color setting. Keep "var(--joplin-divider-color)" and "#888888" as they are.
		colorDescription: t._('A CSS color: one of Joplin\'s theme colors such as var(--joplin-divider-color), or a color such as #888888. Leave it empty for the default.'),
		// TRANSLATORS: End of the description of a color setting. {value} is a CSS color such as var(--joplin-color); no period after it, so that it can be copied.
		defaultColor: value => t._('Default: {value}', { value }),
		// TRANSLATORS: Choice of the setting "Notes to show".
		filterModeCount: t._('The newest notes, up to the maximum number'),
		// TRANSLATORS: Choice of the setting "Notes to show".
		filterModeDays: t._('Notes updated within the number of days (up to the maximum number)'),
		// TRANSLATORS: Choice of the setting "Date display", e.g. "5 minutes ago".
		dateDisplayRelative: t._('Relative (5 minutes ago)'),
		// TRANSLATORS: Choice of the setting "Date display".
		dateDisplayAbsolute: t._('Date and time'),
		// TRANSLATORS: The default of an on/off setting (checked).
		on: t._('On'),
		defaultNumber: (unit, value, min, max) => {
			const v = { value: number(value), min: number(min), max: number(max) };
			switch (unit) {
			// TRANSLATORS: End of a setting's description. {value}, {min} and {max} are numbers.
			case 'px': return t._('Default: {value} px (from {min} to {max}).', v);
			// TRANSLATORS: End of a setting's description. {value}, {min} and {max} are numbers.
			case 'percent': return t._('Default: {value}% (from {min} to {max}).', v);
			// TRANSLATORS: End of a setting's description. {value}, {min} and {max} are numbers.
			case 'lines': return t._('Default: {value} lines (from {min} to {max}).', v);
			// TRANSLATORS: End of a setting's description. {value}, {min} and {max} are numbers.
			case 'chars': return t._('Default: {value} characters (from {min} to {max}).', v);
			// TRANSLATORS: End of a setting's description. {value}, {min} and {max} are numbers.
			case 'notes': return t._('Default: {value} notes (from {min} to {max}).', v);
			// TRANSLATORS: End of a setting's description. {value}, {min} and {max} are numbers.
			default: return t._('Default: {value} days (from {min} to {max}).', v);
			}
		},
		// TRANSLATORS: End of a setting's description. {choice} is the default choice or "On".
		defaultChoice: choice => t._('Default: {choice}.', { choice }),
	};
}
