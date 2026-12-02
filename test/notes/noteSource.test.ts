import { DataApi, displayTitle, fetchFolders, fetchRecentNotes, Folder, folderPath, foldersSignature, MAX_PAGES, PAGE_SIZE } from '../../src/notes/noteSource';

// A fake data API: `notes` newest first, served in pages like Joplin does.
function fakeData(notes: any[], folders: any[] = []) {
	const calls: any[] = [];
	const data: DataApi = {
		async get(path: string[], query: any) {
			calls.push({ path, query });
			const all = path[0] === 'notes' ? notes : folders;
			const start = (query.page - 1) * query.limit;
			const items = all.slice(start, start + query.limit).map(item => {
				const picked: any = {};
				for (const field of query.fields) if (field in item) picked[field] = item[field];
				return picked;
			});
			return { items, has_more: start + query.limit < all.length };
		},
	};
	return { data, calls };
}

const NOW = new Date(2026, 11, 2, 12, 0).getTime();
const HOUR = 60 * 60 * 1000;

// Notes updated 1 hour apart, the newest first.
function notes(count: number, extra: (i: number) => any = () => ({})) {
	return Array.from({ length: count }, (_, i) => ({
		id: `n${i}`,
		title: `Note ${i}`,
		parent_id: 'f1',
		user_updated_time: NOW - i * HOUR,
		is_todo: 0,
		todo_completed: 0,
		markup_language: 1,
		body: `body ${i}`,
		...extra(i),
	}));
}

const newest = (limit: number) => ({ limit, sinceMs: null, showTodos: true });

describe('fetchRecentNotes', () => {
	test('the newest notes, up to the maximum number', async () => {
		const { data, calls } = fakeData(notes(30));
		const result = await fetchRecentNotes(data, newest(10), false);
		expect(result.notes.map(n => n.id)).toEqual(['n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9']);
		expect(result.more).toBe(true);
		expect(calls[0].query).toMatchObject({ order_by: 'user_updated_time', order_dir: 'DESC', limit: PAGE_SIZE, page: 1 });
	});

	test('exactly the maximum number: no "more notes"', async () => {
		const { data } = fakeData(notes(10));
		const result = await fetchRecentNotes(data, newest(10), false);
		expect(result.notes).toHaveLength(10);
		expect(result.more).toBe(false);
	});

	test('conflicts, notes in the trash and notes not decrypted are skipped', async () => {
		const { data } = fakeData(notes(6, i => ({
			is_conflict: i === 1 ? 1 : 0,
			deleted_time: i === 2 ? NOW : 0,
			encryption_applied: i === 3 ? 1 : 0,
		})));
		const result = await fetchRecentNotes(data, newest(10), false);
		expect(result.notes.map(n => n.id)).toEqual(['n0', 'n4', 'n5']);
	});

	test('to-dos are skipped when the setting is off', async () => {
		const { data } = fakeData(notes(4, i => ({ is_todo: i % 2, todo_completed: i === 3 ? NOW : 0 })));
		const shown = await fetchRecentNotes(data, newest(10), false);
		expect(shown.notes.map(n => n.id)).toEqual(['n0', 'n1', 'n2', 'n3']);
		expect(shown.notes[3].todo_completed).toBe(NOW);
		const hidden = await fetchRecentNotes(data, { limit: 10, sinceMs: null, showTodos: false }, false);
		expect(hidden.notes.map(n => n.id)).toEqual(['n0', 'n2']);
	});

	test('within N days: reading stops at the first older note', async () => {
		const { data, calls } = fakeData(notes(500));
		const result = await fetchRecentNotes(data, { limit: 50, sinceMs: NOW - 5.5 * HOUR, showTodos: true }, false);
		expect(result.notes.map(n => n.id)).toEqual(['n0', 'n1', 'n2', 'n3', 'n4', 'n5']);
		expect(result.more).toBe(false);
		expect(calls).toHaveLength(1);
	});

	test('within N days, more notes than the maximum number', async () => {
		const { data } = fakeData(notes(500));
		const result = await fetchRecentNotes(data, { limit: 3, sinceMs: NOW - 10 * HOUR, showTodos: true }, false);
		expect(result.notes).toHaveLength(3);
		expect(result.more).toBe(true);
	});

	test('no note within N days', async () => {
		const { data } = fakeData(notes(5, i => ({ user_updated_time: NOW - (i + 100) * HOUR })));
		const result = await fetchRecentNotes(data, { limit: 20, sinceMs: NOW - 24 * HOUR, showTodos: true }, false);
		expect(result).toEqual({ notes: [], more: false });
	});

	test('reads the next pages when needed, and stops after the last one', async () => {
		const { data, calls } = fakeData(notes(250, i => ({ is_todo: i < 150 ? 1 : 0 })));
		const result = await fetchRecentNotes(data, { limit: 20, sinceMs: null, showTodos: false }, false);
		expect(result.notes[0].id).toBe('n150');
		expect(calls.map(c => c.query.page)).toEqual([1, 2]);
	});

	test('at most MAX_PAGES pages are read', async () => {
		const { data, calls } = fakeData(notes((MAX_PAGES + 5) * PAGE_SIZE, () => ({ is_todo: 1 })));
		const result = await fetchRecentNotes(data, { limit: 20, sinceMs: null, showTodos: false }, false);
		expect(result).toEqual({ notes: [], more: false });
		expect(calls).toHaveLength(MAX_PAGES);
	});

	test('the body is read only for the grid', async () => {
		const { data, calls } = fakeData(notes(2));
		const list = await fetchRecentNotes(data, newest(10), false);
		expect(calls[0].query.fields).not.toContain('body');
		expect(list.notes[0].body).toBeUndefined();
		const grid = await fetchRecentNotes(data, newest(10), true);
		expect(calls[1].query.fields).toContain('body');
		expect(grid.notes[0].body).toBe('body 0');
	});
});

describe('notebooks', () => {
	const list = [
		{ id: 'w', title: 'Work', parent_id: '' },
		{ id: 'a', title: 'Project A', parent_id: 'w' },
		{ id: 'm', title: 'Minutes', parent_id: 'a' },
		{ id: 'x', title: 'Loop X', parent_id: 'y' },
		{ id: 'y', title: 'Loop Y', parent_id: 'x' },
	];

	test('fetchFolders reads every page', async () => {
		const many = Array.from({ length: 150 }, (_, i) => ({ id: `f${i}`, title: `F${i}`, parent_id: '' }));
		const { data, calls } = fakeData([], many);
		const folders = await fetchFolders(data);
		expect(folders.size).toBe(150);
		expect(calls).toHaveLength(2);
	});

	test('folderPath: from the top notebook to the note\'s own', async () => {
		const folders = await fetchFolders(fakeData([], list).data);
		expect(folderPath(folders, 'm')).toEqual(['Work', 'Project A', 'Minutes']);
		expect(folderPath(folders, 'w')).toEqual(['Work']);
		expect(folderPath(folders, 'unknown')).toEqual([]);
		expect(folderPath(folders, '')).toEqual([]);
		expect(folderPath(folders, 'x')).toEqual(['Loop Y', 'Loop X']);
	});

	test('foldersSignature changes when a notebook is renamed or moved, not when the order changes', () => {
		const map = (items: Folder[]) => new Map(items.map(f => [f.id, f]));
		const base = foldersSignature(map(list));
		expect(foldersSignature(map([...list].reverse()))).toBe(base);
		expect(foldersSignature(map(list.map(f => (f.id === 'a' ? { ...f, title: 'Project B' } : f))))).not.toBe(base);
		expect(foldersSignature(map(list.map(f => (f.id === 'm' ? { ...f, parent_id: 'w' } : f))))).not.toBe(base);
	});
});

describe('displayTitle', () => {
	test.each([
		['Note', 'Note'],
		['', '(Untitled)'],
		['   ', '(Untitled)'],
		[null, '(Untitled)'],
	])('%p -> %p', (title, expected) => {
		expect(displayTitle(title, '(Untitled)')).toBe(expected);
	});
});
