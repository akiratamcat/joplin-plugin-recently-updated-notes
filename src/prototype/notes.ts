import joplin from 'api';
import { DateTimeFormat, formatDateTime } from './dateFormat';

// Reads the notes for the list and the grid: newest `user_updated_time`
// first, without conflicts, notes in the trash and notes that are not
// decrypted yet (requirements F-1, F-2).

export interface RecentNote {
	id: string;
	title: string;
	parent_id: string;
	user_updated_time: number;
	is_todo: number;
	markup_language: number;
	body?: string;
}

const PAGE_SIZE = 100;
const MAX_PAGES = 20;

export interface RecentNotes {
	notes: RecentNote[];
	// More notes match than `limit` (the list is cut by the maximum number).
	more: boolean;
}

// v0.1.6: `sinceMs` (the "within N days" filter, requirements F-1): notes
// come newest first, so reading stops at the first note older than it, and
// the work depends only on the number of matching notes. `limit` is always
// applied as the upper bound. One more note than `limit` is looked for, to
// tell whether the list was cut.
export async function fetchRecentNotes(limit: number, withBody: boolean, sinceMs: number | null = null, showTodos = true): Promise<RecentNotes> {
	const fields = ['id', 'title', 'parent_id', 'user_updated_time', 'is_todo', 'is_conflict', 'encryption_applied', 'deleted_time', 'markup_language'];
	if (withBody) fields.push('body');
	const result: RecentNote[] = [];
	let reachedOld = false;
	for (let page = 1; page <= MAX_PAGES && result.length <= limit && !reachedOld; page++) {
		const response = await joplin.data.get(['notes'], {
			fields,
			order_by: 'user_updated_time',
			order_dir: 'DESC',
			limit: PAGE_SIZE,
			page,
		});
		for (const note of response.items) {
			if (sinceMs !== null && note.user_updated_time < sinceMs) {
				reachedOld = true;
				break;
			}
			if (note.is_conflict || note.encryption_applied || note.deleted_time) continue;
			if (!showTodos && note.is_todo) continue;
			result.push(note);
			if (result.length > limit) break;
		}
		if (!response.has_more) break;
	}
	return { notes: result.slice(0, limit), more: result.length > limit };
}

export async function fetchFolderTitles(): Promise<Map<string, string>> {
	const titles = new Map<string, string>();
	for (let page = 1; page <= MAX_PAGES; page++) {
		const response = await joplin.data.get(['folders'], { fields: ['id', 'title'], limit: PAGE_SIZE, page });
		for (const folder of response.items) titles.set(folder.id, folder.title);
		if (!response.has_more) break;
	}
	return titles;
}

export function displayTitle(note: { title: string }): string {
	return note.title && note.title.trim() ? note.title : '(無題)';
}

export async function selectedNoteId(): Promise<string | null> {
	try {
		const note = await joplin.workspace.selectedNote();
		return note ? note.id : null;
	} catch (error) {
		return null;
	}
}

// v0.1.2: dates follow Joplin's "Date format" and "Time format" settings
// (requirements F-4), read again for every drawing.
export async function joplinDateTimeFormat(): Promise<DateTimeFormat> {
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

export function formatNoteTime(ms: number, format: DateTimeFormat): string {
	return formatDateTime(ms, format, undefined);
}
