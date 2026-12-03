import joplin from 'api';
import { escapeHtml, log, recentEntries, timeLabel } from './log';
import { LIST_KEYS, readListFilter } from '../settings';
import { displayTitle, fetchFolderTitles, fetchRecentNotes, formatNoteTime, joplinDateTimeFormat, selectedNoteId } from './notes';
import { ChangeWatcher } from '../notes/changeWatcher';
import { connectChangeTriggers } from '../notes/changeTriggers';

// Prototype v0.1.0: the list in a panel (requirements F-1 to F-6; check P5 in
// docs/03_test/prototype.md). The panel shows which event told the plugin
// about each change, to find out what the automatic update (F-6) can rely on:
// - joplin.workspace.onNoteChange: documented as "when the content of the
//   current note changes"; does it also come for other notes and for sync?
// - joplin.workspace.onNoteSelectionChange and onSyncComplete
// - polling the data API's change list (`events`, as in the REST API)
// v0.5.0: the panel is updated by the production change watcher
// (src/notes/changeWatcher.ts, design section 4.2).

const PANEL_ID = 'recentPanel';

export interface ListPanel {
	toggle(): Promise<void>;
	status(): Record<string, string>;
}

export async function registerListPanel(): Promise<ListPanel> {
	const handle = await joplin.views.panels.create(PANEL_ID);
	await joplin.views.panels.addScript(handle, './webview/panel.css');
	await joplin.views.panels.addScript(handle, './webview/panel.js');

	let lastDrawMs = 0;
	// v0.1.6: with the "within N days" filter, notes drop out as time passes
	// without any change event, so the list is drawn again every minute.
	let filterDays: number | null = null;

	const draw = async () => {
		const t0 = Date.now();
		const filter = await readListFilter();
		const [{ notes, more }, folders, current, dateFormat] = await Promise.all([fetchRecentNotes(filter.limit, false, filter.sinceMs, filter.showTodos), fetchFolderTitles(), selectedNoteId(), joplinDateTimeFormat()]);
		filterDays = filter.days;
		lastDrawMs = Date.now() - t0;
		const dayOf = (ms: number) => new Date(ms).toDateString();
		const rows = notes.map((note, i) => `
			<li class="proto-row${note.id === current ? ' -current' : ''}${i < notes.length - 1 && dayOf(note.user_updated_time) !== dayOf(notes[i + 1].user_updated_time) ? ' -day-end' : ''}" data-note-id="${note.id}">
				<div class="proto-title">${note.is_todo ? '☐ ' : ''}${escapeHtml(displayTitle(note))}</div>
				<div class="proto-meta">${escapeHtml(formatNoteTime(note.user_updated_time, dateFormat))} · ${escapeHtml(folders.get(note.parent_id) || '')}</div>
			</li>`).join('');
		const events = recentEntries('panel', 15).reverse().map(e => `<li>${timeLabel(e.at)} ${escapeHtml(e.text)}</li>`).join('');
		await joplin.views.panels.setHtml(handle, `
			<div class="proto-panel">
				<div class="proto-header">
					<strong>[試作] 最近更新したノート</strong>
					<button data-action="refresh">更新</button>
				</div>
				<ul class="proto-list">${rows || `<li class="proto-meta">${filter.days !== null ? `${filter.days} 日以内に更新したノートはありません` : 'ノートがありません'}</li>`}</ul>
					${more ? `<div class="proto-more">ほかにも${filter.days !== null ? ` ${filter.days} 日以内に更新した` : ''}ノートがあります（最大表示件数 ${filter.limit} 件で切っています）</div>` : ''}
				<div class="proto-events">
					<div class="proto-meta">取得 ${lastDrawMs} ms · events の cursor：${escapeHtml(watcher.cursor() || 'まだない')}</div>
					<div class="proto-meta">変更を知ったきっかけ（新しい順）</div>
					<ul>${events}</ul>
				</div>
			</div>`);
	};

	const watcher = new ChangeWatcher({
		data: joplin.data,
		listener: async reasons => {
			log('panel', `draw: ${[...reasons].join(', ')}`);
			await draw();
		},
		timeRefreshNeeded: () => filterDays !== null,
		log: text => log('notes', text),
	});

	await joplin.views.panels.onMessage(handle, async (message: any) => {
		if (!message) return null;
		if (message.type === 'refresh') {
			await watcher.refreshNow('manual');
		} else if (message.type === 'open') {
			await joplin.commands.execute('openNote', message.noteId);
		}
		return null;
	});

	await connectChangeTriggers(watcher, LIST_KEYS);
	watcher.start();
	await watcher.refreshNow('manual');

	return {
		toggle: async () => {
			const visible = await joplin.views.panels.visible(handle);
			await joplin.views.panels.show(handle, !visible);
		},
		status: () => ({
			'Panel handle': handle,
			'Events cursor': watcher.cursor() || 'none',
			'Panel last fetch ms': String(lastDrawMs),
		}),
	};
}
