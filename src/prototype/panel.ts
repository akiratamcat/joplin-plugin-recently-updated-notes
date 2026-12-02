import joplin from 'api';
import { escapeHtml, log, recentEntries, timeLabel } from './log';
import { LIST_SETTING_KEYS, listFilter } from './settings';
import { displayTitle, fetchFolderTitles, fetchRecentNotes, formatNoteTime, joplinDateTimeFormat, selectedNoteId } from './notes';

// Prototype v0.1.0: the list in a panel (requirements F-1 to F-6; check P5 in
// docs/03_test/prototype.md). The panel shows which event told the plugin
// about each change, to find out what the automatic update (F-6) can rely on:
// - joplin.workspace.onNoteChange: documented as "when the content of the
//   current note changes"; does it also come for other notes and for sync?
// - joplin.workspace.onNoteSelectionChange and onSyncComplete
// - polling the data API's change list (`events`, as in the REST API)

const PANEL_ID = 'recentPanel';
const POLL_INTERVAL_MS = 3000;
const DAYS_REFRESH_INTERVAL_MS = 60 * 1000;
const REFRESH_DELAY_MS = 300;
const NOTE_ITEM_TYPE = 1;
const FOLDER_ITEM_TYPE = 2;

export interface ListPanel {
	toggle(): Promise<void>;
	status(): Record<string, string>;
}

export async function registerListPanel(): Promise<ListPanel> {
	const handle = await joplin.views.panels.create(PANEL_ID);
	await joplin.views.panels.addScript(handle, './webview/panel.css');
	await joplin.views.panels.addScript(handle, './webview/panel.js');

	let refreshTimer: any = null;
	let refreshing = false;
	let refreshAgain = false;
	let eventsCursor: string | null = null;
	let pollingWorks: string = 'unknown';
	let lastDrawMs = 0;
	// v0.1.6: with the "within N days" filter, notes drop out as time passes
	// without any change event, so the list is drawn again every minute.
	let filterDays: number | null = null;

	const draw = async () => {
		const t0 = Date.now();
		const filter = await listFilter();
		const [{ notes, more }, folders, current, dateFormat] = await Promise.all([fetchRecentNotes(filter.limit, false, filter.sinceMs), fetchFolderTitles(), selectedNoteId(), joplinDateTimeFormat()]);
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
					${more ? `<div class="proto-meta proto-more">ほかにも${filter.days !== null ? ` ${filter.days} 日以内に更新した` : ''}ノートがあります（最大表示件数 ${filter.limit} 件で切っています）</div>` : ''}
				<div class="proto-events">
					<div class="proto-meta">取得 ${lastDrawMs} ms · events の定期確認：${escapeHtml(pollingWorks)}</div>
					<div class="proto-meta">変更を知ったきっかけ（新しい順）</div>
					<ul>${events}</ul>
				</div>
			</div>`);
	};

	const refreshNow = async () => {
		if (refreshing) {
			refreshAgain = true;
			return;
		}
		refreshing = true;
		try {
			do {
				refreshAgain = false;
				await draw();
			} while (refreshAgain);
		} catch (error) {
			log('notes', `panel draw failed: ${error && error.message ? error.message : error}`);
		} finally {
			refreshing = false;
		}
	};

	const scheduleRefresh = () => {
		if (refreshTimer) clearTimeout(refreshTimer);
		refreshTimer = setTimeout(() => {
			refreshTimer = null;
			void refreshNow();
		}, REFRESH_DELAY_MS);
	};

	await joplin.views.panels.onMessage(handle, async (message: any) => {
		if (!message) return null;
		if (message.type === 'refresh') {
			log('panel', 'refresh button');
			await refreshNow();
		} else if (message.type === 'open') {
			await joplin.commands.execute('openNote', message.noteId);
		}
		return null;
	});

	await joplin.workspace.onNoteChange(async event => {
		const current = await selectedNoteId();
		const kind = ['', 'create', 'update', 'delete'][event.event] || String(event.event);
		log('panel', `onNoteChange ${kind} (${event.id === current ? 'selected note' : 'another note'}) ${event.id.slice(0, 8)}`);
		scheduleRefresh();
	});

	await joplin.workspace.onNoteSelectionChange(async () => {
		log('panel', 'onNoteSelectionChange');
		scheduleRefresh();
	});

	await joplin.settings.onChange(async event => {
		if (!event.keys.some(key => LIST_SETTING_KEYS.includes(key))) return;
		log('panel', `list settings changed: ${event.keys.join(', ')}`);
		scheduleRefresh();
	});

	await joplin.workspace.onSyncComplete(async (event: any) => {
		log('panel', `onSyncComplete${event && event.withErrors ? ' (with errors)' : ''}`);
		scheduleRefresh();
	});

	const poll = async () => {
		try {
			if (eventsCursor === null) {
				const first = await joplin.data.get(['events'], {});
				eventsCursor = first && first.cursor !== undefined ? String(first.cursor) : null;
				pollingWorks = eventsCursor === null ? 'cursor が取れない' : '動いている';
				log('notes', `events: first cursor ${eventsCursor}`);
				return;
			}
			let hasMore = true;
			let notes = 0;
			let folders = 0;
			while (hasMore) {
				const response = await joplin.data.get(['events'], { cursor: eventsCursor });
				for (const item of response.items || []) {
					if (item.item_type === NOTE_ITEM_TYPE) notes++;
					else if (item.item_type === FOLDER_ITEM_TYPE) folders++;
				}
				if (response.cursor !== undefined) eventsCursor = String(response.cursor);
				hasMore = !!response.has_more;
			}
			if (notes || folders) {
				log('panel', `events polling: ${notes} note change(s), ${folders} notebook change(s)`);
				scheduleRefresh();
			}
		} catch (error) {
			pollingWorks = `エラー：${error && error.message ? error.message : error}`;
			log('notes', `events polling failed: ${pollingWorks}`);
		}
	};
	setInterval(() => void poll(), POLL_INTERVAL_MS);
	setInterval(() => {
		if (filterDays !== null) scheduleRefresh();
	}, DAYS_REFRESH_INTERVAL_MS);
	void poll();

	await refreshNow();

	return {
		toggle: async () => {
			const visible = await joplin.views.panels.visible(handle);
			await joplin.views.panels.show(handle, !visible);
		},
		status: () => ({
			'Panel handle': handle,
			'Events cursor': eventsCursor || 'none',
			'Events polling': pollingWorks,
			'Panel last fetch ms': String(lastDrawMs),
		}),
	};
}
