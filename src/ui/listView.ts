import { displayTitle, Folder, folderPath, RecentNote } from '../notes/noteSource';
import { calendarDaysBetween, DateDisplay, DateTimeFormat, formatNoteDate } from './dateFormat';
import { escapeHtml } from './html';
import { Strings } from './i18n';
import { ColorValues, PanelValues, panelStyle } from '../settingsSpec';

// Builds the HTML of the list panel (design section 2.1). Does not use the
// Joplin API, so that it can be tested with jest. The page's script
// (webview/panel.js) sends a message when a row or the refresh button is
// clicked.

export interface ListInput {
	notes: RecentNote[];
	more: boolean;
	folders: Map<string, Folder>;
	// The note open in the editor, if any.
	currentId: string | null;
	limit: number;
	// The "within N days" filter, or null.
	days: number | null;
	dateDisplay: DateDisplay;
	dateFormat: DateTimeFormat;
	now: number;
	// The font sizes (advanced settings).
	fontSizes: PanelValues;
	colors: ColorValues;
}

const PATH_SEPARATOR = ' > ';

// ☐ before an open to-do and ☑ before a completed one (design D-10).
export function todoMark(note: Pick<RecentNote, 'is_todo' | 'todo_completed'>): string {
	if (!note.is_todo) return '';
	return note.todo_completed ? '☑ ' : '☐ ';
}

function attribute(name: string, value: string | null): string {
	return value ? ` ${name}="${escapeHtml(value)}"` : '';
}

function row(input: ListInput, strings: Strings, note: RecentNote, next: RecentNote | undefined): string {
	const title = displayTitle(note.title, strings.untitled);
	const date = formatNoteDate(note.user_updated_time, input.now, input.dateDisplay, input.dateFormat, { locale: strings.numberLocale, justNow: strings.justNow });
	const path = folderPath(input.folders, note.parent_id);
	const notebook = path.length ? path[path.length - 1] : '';
	const classes = ['rn-row'];
	if (note.id === input.currentId) classes.push('-current');
	// A darker line where the date changes, by calendar days (design 4.5).
	if (next && calendarDaysBetween(next.user_updated_time, note.user_updated_time) !== 0) classes.push('-day-end');
	const meta = [`<span class="rn-date"${attribute('title', date.title)}>${escapeHtml(date.text)}</span>`];
	if (notebook) meta.push(`<span class="rn-notebook"${attribute('title', path.join(PATH_SEPARATOR))}>${escapeHtml(notebook)}</span>`);
	return `<li class="${classes.join(' ')}" data-note-id="${escapeHtml(note.id)}">`
		+ `<div class="rn-title"${attribute('title', title)}>${escapeHtml(todoMark(note) + title)}</div>`
		+ `<div class="rn-meta">${meta.join('<span class="rn-separator"> · </span>')}</div>`
		+ '</li>';
}

export function listHtml(input: ListInput, strings: Strings): string {
	const rows = input.notes.map((note, i) => row(input, strings, note, input.notes[i + 1])).join('');
	let body: string;
	if (rows) {
		body = `<ul class="rn-list">${rows}</ul>`;
	} else {
		const empty = input.days !== null ? strings.noNotesWithinDays(input.days) : strings.noNotes;
		body = `<div class="rn-empty">${escapeHtml(empty)}</div>`;
	}
	let more = '';
	if (input.more) {
		const text = input.days !== null ? strings.moreNotesWithinDays(input.days, input.limit) : strings.moreNotes(input.limit);
		more = `<div class="rn-more">${escapeHtml(text)}</div>`;
	}
	return `<div class="rn-panel" style="${escapeHtml(panelStyle(input.fontSizes, input.colors))}">`
		+ '<div class="rn-header">'
		+ `<span class="rn-heading">${escapeHtml(strings.panelHeading)}</span>`
		+ `<button class="rn-refresh" data-action="refresh"${attribute('title', strings.refresh)}>${escapeHtml(strings.refresh)}</button>`
		+ '</div>'
		+ body
		+ more
		+ '</div>';
}
