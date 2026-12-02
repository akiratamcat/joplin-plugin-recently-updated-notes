import { ListFilter } from '../settingsSpec';

// Reads the notes for the list and the grid (design section 4.1): newest
// `user_updated_time` first, without conflicts, notes in the trash, notes not
// decrypted yet and, when the setting is off, to-dos. The data API is passed
// in (`joplin.data` in the plugin, a fake in the tests), so that this file can
// be tested with jest.

export interface DataApi {
	get(path: string[], query?: any): Promise<any>;
}

export interface RecentNote {
	id: string;
	title: string;
	parent_id: string;
	user_updated_time: number;
	is_todo: number;
	todo_completed: number;
	markup_language: number;
	body?: string;
}

export interface RecentNotes {
	notes: RecentNote[];
	// More notes match than the maximum number: the list was cut.
	more: boolean;
}

export interface Folder {
	id: string;
	title: string;
	parent_id: string;
}

export const PAGE_SIZE = 100;
// At most 2000 notes are read, e.g. when to-dos are hidden and the newest
// notes are all to-dos.
export const MAX_PAGES = 20;

const NOTE_FIELDS = ['id', 'title', 'parent_id', 'user_updated_time', 'is_todo', 'todo_completed', 'markup_language', 'is_conflict', 'encryption_applied', 'deleted_time'];

// Whether a note read from the data API is shown.
export function isListed(note: any, showTodos: boolean): boolean {
	if (note.is_conflict || note.encryption_applied || note.deleted_time) return false;
	if (!showTodos && note.is_todo) return false;
	return true;
}

function toRecentNote(note: any, withBody: boolean): RecentNote {
	const result: RecentNote = {
		id: note.id,
		title: note.title || '',
		parent_id: note.parent_id || '',
		user_updated_time: note.user_updated_time,
		is_todo: note.is_todo ? 1 : 0,
		todo_completed: note.todo_completed || 0,
		markup_language: note.markup_language || 1,
	};
	if (withBody) result.body = note.body || '';
	return result;
}

// With `filter.sinceMs` (within N days), reading stops at the first note older
// than it: notes come newest first, so the work depends only on the number of
// matching notes. Either way one note more than `filter.limit` is looked for,
// to tell whether the list was cut (prototype v0.1.6). The body is read only
// for the grid (`withBody`).
export async function fetchRecentNotes(data: DataApi, filter: Pick<ListFilter, 'limit' | 'sinceMs' | 'showTodos'>, withBody: boolean): Promise<RecentNotes> {
	const fields = withBody ? [...NOTE_FIELDS, 'body'] : NOTE_FIELDS;
	const found: RecentNote[] = [];
	for (let page = 1; page <= MAX_PAGES; page++) {
		const response = await data.get(['notes'], {
			fields,
			order_by: 'user_updated_time',
			order_dir: 'DESC',
			limit: PAGE_SIZE,
			page,
		});
		for (const note of response.items || []) {
			if (filter.sinceMs !== null && note.user_updated_time < filter.sinceMs) return result(found, filter.limit);
			if (!isListed(note, filter.showTodos)) continue;
			found.push(toRecentNote(note, withBody));
			if (found.length > filter.limit) return result(found, filter.limit);
		}
		if (!response.has_more) break;
	}
	return result(found, filter.limit);
}

function result(found: RecentNote[], limit: number): RecentNotes {
	return { notes: found.slice(0, limit), more: found.length > limit };
}

export async function fetchFolders(data: DataApi): Promise<Map<string, Folder>> {
	const folders = new Map<string, Folder>();
	for (let page = 1; ; page++) {
		const response = await data.get(['folders'], { fields: ['id', 'title', 'parent_id'], limit: PAGE_SIZE, page });
		for (const folder of response.items || []) {
			folders.set(folder.id, { id: folder.id, title: folder.title || '', parent_id: folder.parent_id || '' });
		}
		if (!response.has_more) break;
	}
	return folders;
}

// The notebook titles from the top to the note's own notebook, e.g.
// ["Work", "Project A", "Minutes"] (design D-3). A notebook missing from the
// list ends the path; a loop in the parents (broken data) is not followed.
export function folderPath(folders: Map<string, Folder>, folderId: string): string[] {
	const path: string[] = [];
	const seen = new Set<string>();
	let id = folderId;
	while (id && !seen.has(id)) {
		seen.add(id);
		const folder = folders.get(id);
		if (!folder) break;
		path.unshift(folder.title);
		id = folder.parent_id;
	}
	return path;
}

// A string that changes when any notebook is renamed or moved. The change
// watcher compares it on each check, because `events` has no notebook changes
// (prototype P5).
export function foldersSignature(folders: Map<string, Folder>): string {
	return [...folders.values()]
		.map(f => `${f.id}\u0000${f.parent_id}\u0000${f.title}`)
		.sort()
		.join('\u0001');
}

// The title, or `untitled` ("(Untitled)", design D-2) when it is empty.
export function displayTitle(title: string | null | undefined, untitled: string): string {
	return title && title.trim() ? title : untitled;
}
