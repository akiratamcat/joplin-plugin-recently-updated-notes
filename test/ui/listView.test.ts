import { Folder, RecentNote } from '../../src/notes/noteSource';
import { settingsFrom } from '../../src/settingsSpec';
import { stringsFor } from '../../src/ui/i18n';
import { ListInput, listHtml, todoMark } from '../../src/ui/listView';

const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();
const NOW = at(2026, 12, 3, 12, 0);
const en = stringsFor('en');
const ja = stringsFor('ja_JP');

function note(id: string, time: number, extra: Partial<RecentNote> = {}): RecentNote {
	return { id, title: `Note ${id}`, parent_id: 'm', user_updated_time: time, is_todo: 0, todo_completed: 0, markup_language: 1, ...extra };
}

const folders = new Map<string, Folder>([
	['w', { id: 'w', title: 'Work', parent_id: '' }],
	['a', { id: 'a', title: 'Project A', parent_id: 'w' }],
	['m', { id: 'm', title: 'Minutes', parent_id: 'a' }],
]);

function input(extra: Partial<ListInput> = {}): ListInput {
	return {
		notes: [note('1', NOW - 5 * 60 * 1000)],
		more: false,
		folders,
		currentId: null,
		limit: 20,
		days: null,
		dateDisplay: 'relative',
		dateFormat: { date: 'YYYY-MM-DD', time: 'HH:mm' },
		now: NOW,
		fontSizes: { panelTitleFontSizePx: 12, panelDateFontSizePx: 10, panelNotebookFontSizePx: 10 },
		colors: settingsFrom({}).panelColors,
		...extra,
	};
}

// The <li> elements, one string each.
const rows = (html: string) => html.match(/<li[\s\S]*?<\/li>/g) || [];

describe('listHtml', () => {
	test('heading and refresh button', () => {
		const html = listHtml(input(), en);
		expect(html).toContain('<span class="rn-heading">Recently updated notes</span>');
		expect(html).toContain('data-action="refresh"');
		expect(listHtml(input(), ja)).toContain('最近更新したノート');
	});

	test('a row: title, relative date with the date and time on hover, notebook with the full path on hover', () => {
		const [row] = rows(listHtml(input(), en));
		expect(row).toContain('data-note-id="1"');
		expect(row).toContain('<div class="rn-title" title="Note 1">Note 1</div>');
		expect(row).toContain('<span class="rn-date" title="2026-12-03 11:55">5 minutes ago</span>');
		expect(row).toContain('<span class="rn-notebook" title="Work &gt; Project A &gt; Minutes">Minutes</span>');
	});

	test('absolute dates: no hover text', () => {
		const [row] = rows(listHtml(input({ dateDisplay: 'absolute' }), en));
		expect(row).toContain('<span class="rn-date">2026-12-03 11:55</span>');
	});

	test('Japanese', () => {
		const [row] = rows(listHtml(input({ notes: [note('1', NOW - 3 * 60 * 60 * 1000, { title: '' })] }), ja));
		expect(row).toContain('3 時間前');
		expect(row).toContain('（無題）');
	});

	test('the open note is highlighted', () => {
		const html = listHtml(input({ notes: [note('1', NOW), note('2', NOW - 1000)], currentId: '2' }), en);
		const [first, second] = rows(html);
		expect(first).not.toContain('-current');
		expect(second).toContain('class="rn-row -current"');
	});

	test('a darker line where the calendar date changes', () => {
		const html = listHtml(input({
			notes: [note('1', at(2026, 12, 3, 9)), note('2', at(2026, 12, 3, 0, 10)), note('3', at(2026, 12, 2, 23, 50)), note('4', at(2026, 11, 20))],
		}), en);
		expect(rows(html).map(r => r.includes('-day-end'))).toEqual([false, true, true, false]);
	});

	test('to-dos: ☐ open, ☑ completed', () => {
		expect(todoMark({ is_todo: 0, todo_completed: 0 })).toBe('');
		expect(todoMark({ is_todo: 1, todo_completed: 0 })).toBe('☐ ');
		expect(todoMark({ is_todo: 1, todo_completed: NOW })).toBe('☑ ');
		const [open, done] = rows(listHtml(input({ notes: [note('1', NOW, { is_todo: 1 }), note('2', NOW, { is_todo: 1, todo_completed: NOW })] }), en));
		expect(open).toContain('>☐ Note 1</div>');
		expect(done).toContain('>☑ Note 2</div>');
	});

	test('text is escaped', () => {
		const html = listHtml(input({
			notes: [note('1', NOW, { title: '<img src=x onerror="alert(1)">', parent_id: 'x' })],
			folders: new Map([['x', { id: 'x', title: 'A & "B"', parent_id: '' }]]),
		}), en);
		expect(html).not.toContain('<img');
		expect(html).toContain('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
		expect(html).toContain('>A &amp; &quot;B&quot;</span>');
	});

	test('a note whose notebook is unknown: no notebook', () => {
		const [row] = rows(listHtml(input({ notes: [note('1', NOW, { parent_id: 'gone' })] }), en));
		expect(row).not.toContain('rn-notebook');
		expect(row).not.toContain('rn-separator');
	});

	test('font sizes on the panel', () => {
		const html = listHtml(input({ fontSizes: { panelTitleFontSizePx: 16, panelDateFontSizePx: 11, panelNotebookFontSizePx: 13 } }), en);
		expect(html).toContain('<div class="rn-panel" style="--title-font-size: 16px; --date-font-size: 11px; --notebook-font-size: 13px; --panel-background-color: var(--joplin-background-color); ');
	});

	test('no notes', () => {
		expect(listHtml(input({ notes: [] }), en)).toContain('<div class="rn-empty">No notes.</div>');
		expect(listHtml(input({ notes: [], days: 7 }), en)).toContain('No notes were updated within 7 days.');
		expect(listHtml(input({ notes: [], days: 1 }), en)).toContain('No notes were updated within 1 day.');
		expect(listHtml(input({ notes: [], days: 7 }), ja)).toContain('7 日以内に更新したノートはありません');
		expect(listHtml(input({ notes: [] }), en)).not.toContain('rn-list');
	});

	test('cut at the maximum number', () => {
		expect(listHtml(input(), en)).not.toContain('rn-more');
		expect(listHtml(input({ more: true }), en)).toContain('There are more notes (the list stops at the maximum number of notes, 20).');
		expect(listHtml(input({ more: true, days: 7 }), en)).toContain('There are more notes updated within 7 days (the list stops at the maximum number of notes, 20).');
		expect(listHtml(input({ more: true }), ja)).toContain('ほかにもノートがあります（最大表示件数 20 件で切っています）');
	});
});
