import joplin from 'api';
import { ToastType } from 'api/types';
import { escapeHtml, log, timeLabel } from './log';
import { DateTimeFormat } from '../ui/dateFormat';
import { displayTitle, fetchFolderTitles, fetchRecentNotes, formatNoteTime, joplinDateTimeFormat, RecentNote, selectedNoteId } from './notes';
import { PluginAsset, renderThumbnails, RenderMode, setExcerptLimits } from './render';
import { GRID_KEYS, LIST_KEYS, readListFilter, readSettings } from '../settings';
import { gridStyle } from '../settingsSpec';

// Prototype v0.1.0: the grid of thumbnails in the main window's editor area
// (requirements F-8, F-9; checks P1-P4 and P6 in docs/03_test/prototype.md).
//
// Opening and closing follows Note History Diff's editorViewController.ts
// (https://github.com/akiratamcat/joplin-plugin-note-history-diff):
// - Joplin re-runs the activation check only when the note changes, and
//   `showEditorPlugin` only shows an active view, so the view answers
//   "active" for every note and stays hidden until asked for.
// - Joplin remembers a shown view (setting `plugins.shownEditorViewIds`) and
//   re-opens it after a note change or a restart; those openings are told
//   apart from the user's "toggle editor" button and closed again.
// - Only the main window's view is used (handle ending in "-default").
// What is new here:
// - Choosing a card closes the grid first, then opens the note, so that
//   Joplin has nothing to re-open after the note change.
// - The view is shown and hidden with `showEditorPlugin(viewId, show)`, which
//   names this view. Without a view ID, `showEditorPlugin` shows whichever
//   active view comes first, and `toggleEditorPlugin` hides the shown view and
//   shows the next active one: with Note History Diff installed (also active
//   for every note), that showed its history diff instead of the grid
//   (v0.1.0 test, 2026-12-02).

const VIEW_ID = 'recentGridView';
const MAIN_WINDOW_HANDLE_SUFFIX = `-${VIEW_ID}-default`;
const SHOWN_EDITOR_VIEWS_SETTING = 'plugins.shownEditorViewIds';
const AUTO_REOPEN_WINDOW_MS = 2000;
const STARTUP_REOPEN_WINDOW_MS = 5000;

async function globalSetting(key: string): Promise<any> {
	try {
		return await joplin.settings.globalValue(key);
	} catch (error) {
		return null;
	}
}

function viewRememberedAsShown(shownIds: any): boolean | null {
	return Array.isArray(shownIds) ? shownIds.some(id => String(id).includes(VIEW_ID)) : null;
}

function wait(ms: number): Promise<void> {
	return new Promise(resolve => setTimeout(resolve, ms));
}

async function toast(message: string, type: ToastType = ToastType.Info) {
	try {
		await joplin.views.dialogs.showToast({ message, type, duration: 4000 });
	} catch (error) {
		log('grid', `toast failed: ${error}`);
	}
}

export interface GridView {
	show(): Promise<void>;
	status(): Record<string, string>;
}

interface LastRender {
	mode: RenderMode;
	loadAssets: boolean;
	notes: number;
	fetchMs: number;
	renderMs: number;
	setHtmlMs: number;
	calls: number;
	assets: string[];
	errors: number;
}

export async function registerGridView(): Promise<GridView> {
	const reopenExpected = viewRememberedAsShown(await globalSetting(SHOWN_EDITOR_VIEWS_SETTING));

	let viewHandle: string | null = null;
	let windowNoteId: string | null = null;
	// Whether the grid is open (asked for by the user), and on which note.
	let gridOnNote: string | null = null;
	let lastNoteChangeAt = 0;
	let shownAtNoteChange = false;
	let firstShownSeen = false;
	let closing = false;
	let setupAt = 0;
	let rendering = false;
	let mode: RenderMode = 'each';
	let loadAssets = false;
	let lastRender: LastRender | null = null;
	const assetResults: string[] = [];

	const isVisible = async () => {
		if (!viewHandle) return false;
		try {
			return await joplin.views.editors.isVisible(viewHandle);
		} catch (error) {
			return false;
		}
	};

	const setHtml = async (html: string) => {
		if (!viewHandle) return;
		await joplin.views.editors.setHtml(viewHandle, html);
	};

	const toolbar = (busy: boolean) => `
		<div class="proto-toolbar">
			<button data-action="refresh" ${busy ? 'disabled' : ''}>描画し直す</button>
			<button data-action="mode" ${busy ? 'disabled' : ''}>描画方法：${mode === 'each' ? '1 件ずつ' : 'まとめて'}</button>
			<button data-action="assets" ${busy ? 'disabled' : ''}>追加ファイル：${loadAssets ? '読み込む' : '読み込まない'}</button>
			<button data-action="close">閉じる</button>
		</div>`;

	const drawLoading = async () => {
		await setHtml(`<div class="proto-grid-root">${toolbar(true)}<p class="proto-info">読み込み中…</p></div>`);
	};

	const render = async () => {
		if (!viewHandle || rendering) return;
		rendering = true;
		try {
			await drawLoading();
			const t0 = Date.now();
			const filter = await readListFilter();
			const [{ notes, more }, folders, dateFormat, settings] = await Promise.all([fetchRecentNotes(filter.limit, true, filter.sinceMs, filter.showTodos), fetchFolderTitles(), joplinDateTimeFormat(), readSettings().then(s => s.grid)]);
			const fetchMs = Date.now() - t0;
			setExcerptLimits(settings.gridExcerptLines, settings.gridExcerptChars);
			const thumbnails = await renderThumbnails(notes, mode);
			const current = await selectedNoteId();
			const html = gridHtml(notes, folders, dateFormat, thumbnails.html, thumbnails.cssStrings, thumbnails.pluginAssets, current);
			const timing = `取得 ${fetchMs} ms / 描画 ${thumbnails.renderMs} ms（renderMarkup ${thumbnails.calls} 回）`;
			const assetNames = thumbnails.pluginAssets.map(a => `${a.name} (${a.mime}${a.pathIsAbsolute ? ', absolute' : ''})`);
			const info = `
				<div class="proto-info">
					<div>${filter.days !== null ? `${filter.days} 日以内 ` : ''}${notes.length} 件 / ${escapeHtml(timing)} / 画面への反映 <span id="proto-applied">計測中</span></div>
					<div>追加ファイル：${assetNames.length ? escapeHtml(assetNames.join(', ')) : 'なし'}</div>
					<div id="proto-asset-results"></div>
					${thumbnails.errors.length ? `<div class="proto-error">描画のエラー：${escapeHtml(thumbnails.errors.join(' | '))}</div>` : ''}
				</div>
				${more ? `<div class="proto-more">ほかにも${filter.days !== null ? ` ${filter.days} 日以内に更新した` : ''}ノートがあります（最大表示件数 ${filter.limit} 件で切っています）</div>` : ''}`;
			const t1 = Date.now();
			await setHtml(`<div class="proto-grid-root" style="${escapeHtml(gridStyle(settings))}" data-sent-at="${Date.now()}">${toolbar(false)}${info}${html}</div>`);
			const setHtmlMs = Date.now() - t1;
			lastRender = { mode, loadAssets, notes: notes.length, fetchMs, renderMs: thumbnails.renderMs, setHtmlMs, calls: thumbnails.calls, assets: thumbnails.pluginAssets.map(a => a.name), errors: thumbnails.errors.length };
			log('grid', `drawn: ${notes.length} notes, fetch ${fetchMs} ms, render ${thumbnails.renderMs} ms (${mode}), setHtml ${setHtmlMs} ms, assets ${loadAssets ? 'loaded' : 'not loaded'}`);
		} catch (error) {
			log('grid', `render failed: ${error && error.message ? error.message : error}`);
			await setHtml(`<div class="proto-grid-root">${toolbar(false)}<p class="proto-error">表示できませんでした：${escapeHtml(String(error && error.message ? error.message : error))}</p></div>`);
		} finally {
			rendering = false;
		}
	};

	const gridHtml = (notes: RecentNote[], folders: Map<string, string>, dateFormat: DateTimeFormat, thumbs: Map<string, string>, cssStrings: string[], assets: PluginAsset[], current: string | null) => {
		const cards = notes.map(note => {
			const thumb = thumbs.has(note.id) ? thumbs.get(note.id) : '<p class="proto-error">描画できませんでした</p>';
			const folder = folders.get(note.parent_id) || '';
			return `
				<div class="proto-card${note.id === current ? ' -current' : ''}" data-note-id="${note.id}" title="${escapeHtml(displayTitle(note))}">
					<div class="proto-thumb"><div class="proto-thumb-inner">${thumb}</div></div>
					<div class="proto-caption">
						<div class="proto-title">${note.is_todo ? '☐ ' : ''}${escapeHtml(displayTitle(note))}</div>
						<div class="proto-meta">${escapeHtml(formatNoteTime(note.user_updated_time, dateFormat))}</div>
						<div class="proto-meta">${escapeHtml(folder)}</div>
					</div>
				</div>`;
		}).join('');
		const assetJson = loadAssets ? JSON.stringify(assets).replace(/</g, '\\u003c') : '[]';
		return `
			<style>${cssStrings.join('\n')}</style>
			<script type="application/json" id="proto-assets">${assetJson}</script>
			${cards ? `<div class="proto-grid">${cards}</div>` : `<p class="proto-info">表示するノートがありません（絞り込みの条件に合うノートがない）</p>`}`;
	};

	const close = async (why: string): Promise<boolean> => {
		log('grid', `close (${why})`);
		gridOnNote = null;
		if (!(await isVisible())) return true;
		await drawLoading();
		closing = true;
		try {
			for (let attempt = 1; attempt <= 2; attempt++) {
				await joplin.commands.execute('showEditorPlugin', viewHandle, false);
				await wait(300);
				const stillVisible = await isVisible();
				log('grid', `after showEditorPlugin(hide) (attempt ${attempt}): visible=${stillVisible}`);
				if (!stillVisible) return true;
			}
			return false;
		} finally {
			closing = false;
		}
	};

	const openGrid = async (noteId: string) => {
		gridOnNote = noteId;
		await render();
	};

	const closeAutoOpened = async (why: string, noteId: string) => {
		if (!(await close(why))) {
			log('grid', 'could not switch back: showing the grid instead');
			await openGrid(noteId);
		}
	};

	const handleShown = async (noteId: string | null, source: 'update' | 'webview') => {
		const visible = await isVisible();
		log('grid', `${source === 'update' ? 'onUpdate' : 'webview shown'} visible=${visible} note=${!noteId ? 'none' : noteId === gridOnNote ? 'grid note' : 'other'}${closing ? ' (closing)' : ''}`);
		if (!visible || !noteId || closing) return;
		if (gridOnNote) return; // Already showing the grid.
		const first = !firstShownSeen;
		firstShownSeen = true;
		const startupReopen = first && (reopenExpected === null ? Date.now() - setupAt < STARTUP_REOPEN_WINDOW_MS : reopenExpected);
		if (startupReopen) {
			await closeAutoOpened('re-opened by Joplin at startup', noteId);
			return;
		}
		const sinceNoteChange = Date.now() - lastNoteChangeAt;
		const noteChangeReopen = shownAtNoteChange && sinceNoteChange < AUTO_REOPEN_WINDOW_MS;
		shownAtNoteChange = false;
		if (noteChangeReopen) {
			await closeAutoOpened('re-opened by Joplin after a note change', noteId);
			return;
		}
		log('grid', `shown by the toggle editor button (${sinceNoteChange} ms after a note change)`);
		await openGrid(noteId);
	};

	const handleNoteChange = async (noteId: string | null) => {
		lastNoteChangeAt = Date.now();
		const visible = await isVisible();
		const remembered = viewRememberedAsShown(await globalSetting(SHOWN_EDITOR_VIEWS_SETTING));
		shownAtNoteChange = visible || (remembered === null ? gridOnNote !== null : remembered);
		log('grid', `note changed (visible=${visible}, remembered as shown=${remembered === null ? 'unknown' : remembered}, grid open=${gridOnNote !== null})`);
		if (gridOnNote || visible) await close('note changed');
	};

	const openNoteFromCard = async (noteId: string) => {
		log('grid', `card chosen (${noteId === windowNoteId ? 'the current note' : 'another note'})`);
		const closed = await close('card chosen');
		if (!closed) log('grid', 'the grid is still shown after closing');
		if (noteId !== windowNoteId) await joplin.commands.execute('openNote', noteId);
	};

	await joplin.views.editors.register(VIEW_ID, {
		onSetup: async (handle: string) => {
			if (!handle.endsWith(MAIN_WINDOW_HANDLE_SUFFIX)) {
				log('grid', `onSetup for another window: not used (${handle})`);
				return;
			}
			viewHandle = handle;
			setupAt = Date.now();
			log('grid', `onSetup (left open at the last exit: ${reopenExpected === null ? 'unknown' : reopenExpected})`);
			await joplin.views.editors.addScript(handle, './webview/grid.css');
			await joplin.views.editors.addScript(handle, './webview/grid.js');
			await joplin.views.editors.onMessage(handle, async (message: any) => {
				if (!message) return null;
				switch (message.type) {
				case 'shown':
					await handleShown(windowNoteId, 'webview');
					break;
				case 'open':
					await openNoteFromCard(message.noteId);
					break;
				case 'close':
					await close('close button');
					break;
				case 'refresh':
					await render();
					break;
				case 'mode':
					mode = mode === 'each' ? 'batch' : 'each';
					await render();
					break;
				case 'assets':
					loadAssets = !loadAssets;
					await render();
					break;
				case 'applied':
					log('grid', `applied in the webview: ${message.ms} ms`);
					break;
				case 'assetResult':
					assetResults.push(`${timeLabel(Date.now())} ${message.name}: ${message.result}`);
					log('grid', `asset ${message.name}: ${message.result} (${message.url})`);
					break;
				}
				return null;
			});
			await joplin.views.editors.onUpdate(handle, async event => {
				if (event.noteId) windowNoteId = event.noteId;
				await handleShown(event.noteId || null, 'update');
			});
		},
		onActivationCheck: async event => {
			if (!event.handle.endsWith(MAIN_WINDOW_HANDLE_SUFFIX)) return false;
			const previous = windowNoteId;
			const noteId = event.noteId || null;
			windowNoteId = noteId;
			log('grid', `onActivationCheck (${previous === null ? 'first' : previous === noteId ? 'same note' : 'note changed'})`);
			if (previous !== null && previous !== noteId) void handleNoteChange(noteId);
			return !!noteId;
		},
	});

	// v0.1.4: draw again when a grid setting changes while the grid is shown.
	await joplin.settings.onChange(async event => {
		if (!event.keys.some(key => LIST_KEYS.includes(key) || GRID_KEYS.includes(key))) return;
		log('grid', `settings changed: ${event.keys.join(', ')}`);
		if (gridOnNote && await isVisible()) await render();
	});

	return {
		show: async () => {
			const noteId = await selectedNoteId();
			if (!noteId) {
				log('grid', 'show: no note selected');
				await toast('ノートを選んでから表示してください（試作）');
				return;
			}
			if (windowNoteId && noteId !== windowNoteId) {
				log('grid', 'show: requested from another window');
				await toast('グリッド表示はメインウィンドウでだけ使えます（試作）');
				return;
			}
			// Without a handle, showEditorPlugin would get no view id and show
			// whichever active view comes first.
			if (!viewHandle) {
				log('grid', 'show: the main window\'s view is not set up yet');
				await toast('グリッド表示の準備ができていません。少し待ってからもう一度試してください（試作）');
				return;
			}
			if (await isVisible()) {
				log('grid', 'show: already shown, drawing again');
				gridOnNote = noteId;
				await render();
				return;
			}
			gridOnNote = noteId;
			await joplin.commands.execute('showEditorPlugin', viewHandle, true);
			await wait(300);
			const visible = await isVisible();
			log('grid', `after showEditorPlugin: visible=${visible}`);
			if (!visible) {
				gridOnNote = null;
				await toast('グリッド表示はメインウィンドウでだけ使えます（試作）');
				return;
			}
			await render();
		},
		status: () => ({
			'Grid view handle': viewHandle || 'none',
			'Grid open on note': gridOnNote || 'no',
			'Main window note': windowNoteId || 'none',
			'Render mode': mode,
			'Load plugin assets': String(loadAssets),
			'Last render': lastRender ? JSON.stringify(lastRender) : 'none',
			'Asset load results': assetResults.slice(-30).join(' | ') || 'none',
		}),
	};
}
