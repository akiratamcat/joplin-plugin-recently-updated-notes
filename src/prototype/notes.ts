import joplin from 'api';
import { DateTimeFormat, formatDateTime } from '../ui/dateFormat';
import * as source from '../notes/noteSource';

// v0.4.0: the notes are read by the production module (src/notes/noteSource.ts,
// design section 4.1). These wrappers keep the prototype's calls.

export type RecentNote = source.RecentNote;
export type RecentNotes = source.RecentNotes;

export async function fetchRecentNotes(limit: number, withBody: boolean, sinceMs: number | null = null, showTodos = true): Promise<RecentNotes> {
	return source.fetchRecentNotes(joplin.data, { limit, sinceMs, showTodos }, withBody);
}

// Notebook ID -> its own title.
export async function fetchFolderTitles(): Promise<Map<string, string>> {
	const titles = new Map<string, string>();
	for (const folder of (await source.fetchFolders(joplin.data)).values()) titles.set(folder.id, folder.title);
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
