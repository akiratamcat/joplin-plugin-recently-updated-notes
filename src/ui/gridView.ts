import { displayTitle, Folder, folderPath, RecentNote } from '../notes/noteSource';
import { ColorValues, gridStyle, GridValues } from '../settingsSpec';
import { PluginAsset, Thumbnail } from '../thumbnails/thumbnailRenderer';
import { DateDisplay, DateTimeFormat, formatNoteDate } from './dateFormat';
import { escapeHtml } from './html';
import { Strings } from './i18n';
import { todoMark } from './listView';

// Builds the HTML of the grid in the editor area (design section 2.2). Does
// not use the Joplin API, so that it can be tested with jest. The page's
// script (webview/grid.js) sends a message when a card or a button is
// clicked, and loads the plugin assets listed in #rg-assets.

export interface GridInput {
	notes: RecentNote[];
	more: boolean;
	folders: Map<string, Folder>;
	thumbnails: Map<string, Thumbnail>;
	cssStrings: string[];
	pluginAssets: PluginAsset[];
	// The note open in the editor, if any.
	currentId: string | null;
	limit: number;
	// The "within N days" filter, or null.
	days: number | null;
	dateDisplay: DateDisplay;
	dateFormat: DateTimeFormat;
	now: number;
	// The grid settings (advanced settings, U-22).
	look: GridValues;
	colors: ColorValues;
}

const PATH_SEPARATOR = ' > ';

function attribute(name: string, value: string | null): string {
	return value ? ` ${name}="${escapeHtml(value)}"` : '';
}

function header(strings: Strings, buttons: boolean): string {
	const button = (action: string, label: string) => `<button class="rg-button" data-action="${action}">${escapeHtml(label)}</button>`;
	return '<div class="rg-header">'
		+ `<span class="rg-heading">${escapeHtml(strings.panelHeading)}</span>`
		+ (buttons ? `<span class="rg-buttons">${button('refresh', strings.refresh)}${button('close', strings.close)}</span>` : '')
		+ '</div>';
}

function thumbnailHtml(thumbnail: Thumbnail | undefined, strings: Strings): string {
	if (!thumbnail || thumbnail.kind === 'empty') {
		return `<div class="rg-thumb -empty"><span class="rg-no-body">${escapeHtml(strings.noBody)}</span></div>`;
	}
	if (thumbnail.kind === 'failed') {
		return `<div class="rg-thumb"><div class="rg-thumb-inner"><div class="rg-plain">${escapeHtml(thumbnail.text)}</div></div></div>`;
	}
	// The HTML from Joplin's renderer is used as it is (design section 4.3).
	return `<div class="rg-thumb"><div class="rg-thumb-inner">${thumbnail.html}</div></div>`;
}

function card(input: GridInput, strings: Strings, note: RecentNote): string {
	const title = displayTitle(note.title, strings.untitled);
	const date = formatNoteDate(note.user_updated_time, input.now, input.dateDisplay, input.dateFormat, { locale: strings.numberLocale, justNow: strings.justNow });
	const path = folderPath(input.folders, note.parent_id);
	const notebook = path.length ? path[path.length - 1] : '';
	const classes = ['rg-card'];
	if (note.id === input.currentId) classes.push('-current');
	return `<div class="${classes.join(' ')}" data-note-id="${escapeHtml(note.id)}"${attribute('title', title)}>`
		+ thumbnailHtml(input.thumbnails.get(note.id), strings)
		+ '<div class="rg-caption">'
		+ `<div class="rg-title">${escapeHtml(todoMark(note) + title)}</div>`
		+ `<div class="rg-meta rg-date"${attribute('title', date.title)}>${escapeHtml(date.text)}</div>`
		+ (notebook ? `<div class="rg-meta rg-notebook"${attribute('title', path.join(PATH_SEPARATOR))}>${escapeHtml(notebook)}</div>` : '')
		+ '</div>'
		+ '</div>';
}

export function gridHtml(input: GridInput, strings: Strings): string {
	const cards = input.notes.map(note => card(input, strings, note)).join('');
	let body: string;
	if (cards) {
		body = `<div class="rg-grid">${cards}</div>`;
	} else {
		const empty = input.days !== null ? strings.noNotesWithinDays(input.days) : strings.noNotes;
		body = `<div class="rg-empty">${escapeHtml(empty)}</div>`;
	}
	let more = '';
	if (input.more) {
		const text = input.days !== null ? strings.moreNotesWithinDays(input.days, input.limit) : strings.moreNotes(input.limit);
		more = `<div class="rg-more">${escapeHtml(text)}</div>`;
	}
	// The renderer's CSS must not end the <style> element, and the asset list
	// must not end the <script> element.
	const css = input.cssStrings.join('\n').replace(/<\/style/gi, '<\\/style');
	const assets = JSON.stringify(input.pluginAssets).replace(/</g, '\\u003c');
	return `<div class="rg-root" style="${escapeHtml(gridStyle(input.look, input.colors))}">`
		+ header(strings, true)
		+ more
		+ `<style>${css}</style>`
		+ `<script type="application/json" id="rg-assets">${assets}</script>`
		+ body
		+ '</div>';
}

// Shown while the grid is opened and drawn for the first time.
export function gridLoadingHtml(strings: Strings): string {
	return `<div class="rg-root">${header(strings, false)}<div class="rg-message">${escapeHtml(strings.loading)}</div></div>`;
}

// Shown when the notes could not be read (the error is in the log).
export function gridErrorHtml(strings: Strings, error: string): string {
	return `<div class="rg-root">${header(strings, true)}<div class="rg-message -error">${escapeHtml(strings.gridFailed(error))}</div></div>`;
}
