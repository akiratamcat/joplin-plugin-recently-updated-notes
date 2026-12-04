import { Folder, RecentNote } from '../../src/notes/noteSource';
import { settingsFrom } from '../../src/settingsSpec';
import { Thumbnail } from '../../src/thumbnails/thumbnailRenderer';
import { GridInput, gridErrorHtml, gridHtml, gridLoadingHtml } from '../../src/ui/gridView';
import { stringsFor } from '../../src/ui/i18n';

const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();
const NOW = at(2026, 12, 3, 12, 0);
const en = stringsFor('en');
const ja = stringsFor('ja_JP');

function note(id: string, time: number, extra: Partial<RecentNote> = {}): RecentNote {
	return { id, title: `Note ${id}`, parent_id: 'm', user_updated_time: time, is_todo: 0, todo_completed: 0, markup_language: 1, body: 'x', ...extra };
}

const folders = new Map<string, Folder>([
	['w', { id: 'w', title: 'Work', parent_id: '' }],
	['m', { id: 'm', title: 'Minutes', parent_id: 'w' }],
]);

function input(extra: Partial<GridInput> = {}): GridInput {
	return {
		notes: [note('1', NOW - 5 * 60 * 1000)],
		more: false,
		folders,
		thumbnails: new Map<string, Thumbnail>([['1', { kind: 'html', html: '<div id="rendered-md"><p>Body</p></div>' }]]),
		cssStrings: [],
		pluginAssets: [],
		currentId: null,
		limit: 20,
		days: null,
		dateDisplay: 'relative',
		dateFormat: { date: 'YYYY-MM-DD', time: 'HH:mm' },
		now: NOW,
		look: settingsFrom({}).grid,
		colors: settingsFrom({}).gridColors,
		...extra,
	};
}

// The cards, one string each (a card ends where the next one starts).
const cards = (html: string) => html.split('<div class="rg-card').slice(1);

describe('gridHtml', () => {
	test('header with the refresh and close buttons, the grid settings as CSS variables', () => {
		const html = gridHtml(input(), en);
		expect(html).toContain('<span class="rg-heading">Recently updated notes</span>');
		expect(html).toContain('data-action="refresh">Refresh</button>');
		expect(html).toContain('data-action="close">Close</button>');
		expect(html).toContain('--card-min-width: 300px');
	});

	test('a card: thumbnail, title, relative date with the date on hover, notebook with the full path on hover', () => {
		const [card] = cards(gridHtml(input(), en));
		expect(card).toContain('data-note-id="1" title="Note 1"');
		expect(card).toContain('<div class="rg-thumb-inner"><div id="rendered-md"><p>Body</p></div></div>');
		expect(card).toContain('<div class="rg-title">Note 1</div>');
		expect(card).toContain('<div class="rg-meta rg-date" title="2026-12-03 11:55">5 minutes ago</div>');
		expect(card).toContain('<div class="rg-meta rg-notebook" title="Work &gt; Minutes">Minutes</div>');
	});

	test('the open note, to-dos, untitled', () => {
		const html = gridHtml(input({
			notes: [note('1', NOW, { is_todo: 1 }), note('2', NOW, { is_todo: 1, todo_completed: NOW, title: '' })],
			currentId: '2',
		}), ja);
		const [first, second] = cards(html);
		expect(first).not.toContain('-current');
		expect(first).toContain('>☐ Note 1</div>');
		expect(second).toContain(' -current"');
		expect(second).toContain('>☑ （無題）</div>');
	});

	test('empty body: "(No content)"; failed: the start of the body as text', () => {
		const html = gridHtml(input({
			notes: [note('1', NOW), note('2', NOW), note('3', NOW)],
			thumbnails: new Map<string, Thumbnail>([['1', { kind: 'empty' }], ['2', { kind: 'failed', text: '# Title <b>' }]]),
		}), en);
		const [empty, failed, missing] = cards(html);
		expect(empty).toContain('<div class="rg-thumb -empty"><span class="rg-no-body">(No content)</span></div>');
		expect(failed).toContain('<div class="rg-plain"># Title &lt;b&gt;</div>');
		expect(missing).toContain('(No content)');
		expect(gridHtml(input({ thumbnails: new Map([['1', { kind: 'empty' }]]) }), ja)).toContain('（本文なし）');
	});

	test('text is escaped, the renderer\'s CSS and the asset list cannot end their elements', () => {
		const html = gridHtml(input({
			notes: [note('1', NOW, { title: '<img src=x>' })],
			cssStrings: ['a {} </style><b>x</b>'],
			pluginAssets: [{ name: '</script>.js', mime: 'application/javascript', path: 'p' }],
		}), en);
		expect(html).not.toContain('<img');
		expect(html).toContain('&lt;img src=x&gt;');
		expect(html.match(/<\/style>/g)).toHaveLength(1);
		expect(html.match(/<\/script>/g)).toHaveLength(1);
		expect(html).toContain('"name":"\\u003c/script>.js"');
	});

	test('no notes, and cut at the maximum number', () => {
		expect(gridHtml(input({ notes: [] }), en)).toContain('<div class="rg-empty">No notes.</div>');
		expect(gridHtml(input({ notes: [], days: 7 }), en)).toContain('No notes were updated within 7 days.');
		expect(gridHtml(input({ notes: [] }), en)).not.toContain('rg-grid');
		expect(gridHtml(input({ more: true }), en)).toContain('<div class="rg-more">There are more notes (the list stops at the maximum number of notes, 20).</div>');
		expect(gridHtml(input(), en)).not.toContain('rg-more');
	});

	test('absolute dates: no hover text', () => {
		const [card] = cards(gridHtml(input({ dateDisplay: 'absolute' }), en));
		expect(card).toContain('<div class="rg-meta rg-date">2026-12-03 11:55</div>');
	});
});

describe('loading and error', () => {
	test('loading: no buttons', () => {
		const html = gridLoadingHtml(ja);
		expect(html).toContain('読み込み中');
		expect(html).not.toContain('data-action');
	});

	test('error: the message, escaped, with the buttons', () => {
		const html = gridErrorHtml(en, '<bad>');
		expect(html).toContain('The notes could not be shown: &lt;bad&gt;');
		expect(html).toContain('data-action="refresh"');
	});
});
