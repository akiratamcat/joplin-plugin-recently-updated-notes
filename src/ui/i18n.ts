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
}

export function stringsFor(joplinLocale: string | null | undefined): Strings {
	const locale = resolveLocale(joplinLocale || '');
	const t = new Translator(locale, (catalogs as Record<string, Catalog>)[locale] || null);
	const numberLocale = locale === 'en' ? undefined : locale.replace('_', '-');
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
	};
}

