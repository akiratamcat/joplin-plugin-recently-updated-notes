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

export async function fetchRecentNotes(limit: number, withBody: boolean): Promise<RecentNote[]> {
	const fields = ['id', 'title', 'parent_id', 'user_updated_time', 'is_todo', 'is_conflict', 'encryption_applied', 'deleted_time', 'markup_language'];
	if (withBody) fields.push('body');
	const result: RecentNote[] = [];
	for (let page = 1; page <= MAX_PAGES && result.length < limit; page++) {
		const response = await joplin.data.get(['notes'], {
			fields,
			order_by: 'user_updated_time',
			order_dir: 'DESC',
			limit: PAGE_SIZE,
			page,
		});
		for (const note of response.items) {
			if (note.is_conflict || note.encryption_applied || note.deleted_time) continue;
			result.push(note);
			if (result.length >= limit) break;
		}
		if (!response.has_more) break;
	}
	return result;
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
