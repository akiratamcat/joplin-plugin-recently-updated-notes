import joplin from 'api';
import { ChangeReason } from './notes/changeWatcher';
import { fetchFolders, fetchRecentNotes } from './notes/noteSource';
import { readDateTimeFormat, readSettings } from './settings';
import { listFilterFrom, Settings } from './settingsSpec';
import { RenderResult, ThumbnailRenderer } from './thumbnails/thumbnailRenderer';
import { gridErrorHtml, gridHtml, gridLoadingHtml } from './ui/gridView';
import { Strings } from './ui/i18n';

// The grid of thumbnails in the main window's editor area (design sections
// 2.2 and 4.4): registers the editor view, opens and closes it, and draws it.
// The opening and closing are the prototype's (src/prototype/grid.ts until v0.6.3;
// v0.1.1 to v0.1.8, check P4), which follow Note History Diff's
// editorViewController.ts:
// - Joplin re-runs the activation check only when the note changes, and
//   `showEditorPlugin` only shows an active view, so the view answers
//   "active" for every note and stays hidden until asked for.
// - Joplin remembers a shown view (setting `plugins.shownEditorViewIds`) and
//   re-opens it after a note change or a restart; those openings are told
//   apart from the user's "toggle editor" button and closed again.
// - Only the main window's view is used (handle ending in "-default").
// - Choosing a card closes the grid first, then opens the note, so that
//   Joplin has nothing to re-open after the note change.
// - The view is shown and hidden with `showEditorPlugin(viewId, show)`, which
//   names this view. Without a view ID, `showEditorPlugin` and
//   `toggleEditorPlugin` may show another plugin's view (prototype v0.1.0).
// While the grid is open, the change watcher's reasons draw it again (F-6);
// thumbnails already drawn are kept (thumbnailRenderer.ts).

const VIEW_ID = 'recentGridView';
const MAIN_WINDOW_HANDLE_SUFFIX = `-${VIEW_ID}-default`;
const SHOWN_EDITOR_VIEWS_SETTING = 'plugins.shownEditorViewIds';
const AUTO_REOPEN_WINDOW_MS = 2000;
const STARTUP_REOPEN_WINDOW_MS = 5000;
const SHOW_WAIT_MS = 300;

const RENDER_OPTIONS = {
	audioPlayerEnabled: false,
	videoPlayerEnabled: false,
	pdfViewerEnabled: false,
};

// Why the grid was not shown; the caller tells the user (design 2.3).
export type ShowResult = 'shown' | 'noNote' | 'otherWindow' | 'notReady';

export interface GridOptions {
	strings: Strings;
	log: (text: string) => void;
}

export interface Grid {
	// Shows the grid, or draws it again when it is shown.
	show(): Promise<ShowResult>;
	// Called by the change watcher.
	update(reasons: Set<ChangeReason>): Promise<void>;
	// Whether the grid must be drawn again every minute.
	timeRefreshNeeded(): boolean;
	// For the prototype's "copy status" command.
	status(): Record<string, string>;
}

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

function message(error: any): string {
	return error && error.message ? error.message : String(error);
}

async function selectedNoteId(): Promise<string | null> {
	try {
		const ids = await joplin.workspace.selectedNoteIds();
		return ids && ids.length ? ids[0] : null;
	} catch (error) {
		return null;
	}
}

export async function registerGrid(options: GridOptions): Promise<Grid> {
	const { strings, log } = options;
	const reopenExpected = viewRememberedAsShown(await globalSetting(SHOWN_EDITOR_VIEWS_SETTING));
	const renderer = new ThumbnailRenderer(
		async (markupLanguage, markup) => await joplin.commands.execute('renderMarkup', markupLanguage, markup, null, RENDER_OPTIONS) as RenderResult,
	);

	let viewHandle: string | null = null;
	let windowNoteId: string | null = null;
	// Whether the grid is open (asked for by the user), and on which note.
	let gridOnNote: string | null = null;
	let lastNoteChangeAt = 0;
	let shownAtNoteChange = false;
	let firstShownSeen = false;
	let closing = false;
	let setupAt = 0;
	// Changes not drawn because the view was not visible.
	let stale = false;
	let drawing = false;
	let drawAgain = false;
	let settings: Settings | null = null;
	let lastDraw = 'none';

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

	const drawOnce = async () => {
		const start = Date.now();
		settings = await readSettings();
		const filter = listFilterFrom(settings, start);
		const [{ notes, more }, folders, currentId, dateFormat] = await Promise.all([
			fetchRecentNotes(joplin.data, filter, true),
			fetchFolders(joplin.data),
			selectedNoteId(),
			readDateTimeFormat(),
		]);
		const fetched = Date.now();
		const thumbnails = await renderer.render(notes, { maxLines: settings.grid.gridExcerptLines, maxChars: settings.grid.gridExcerptChars });
		const rendered = Date.now();
		if (!gridOnNote) return; // Closed meanwhile.
		await setHtml(gridHtml({
			notes,
			more,
			folders,
			thumbnails: thumbnails.byId,
			cssStrings: thumbnails.cssStrings,
			pluginAssets: thumbnails.pluginAssets,
			currentId,
			limit: filter.limit,
			days: filter.days,
			dateDisplay: settings.dateDisplay,
			dateFormat,
			now: start,
			look: settings.grid,
		}, strings));
		lastDraw = `${notes.length} notes, ${thumbnails.rendered} drawn, fetch ${fetched - start} ms, render ${rendered - fetched} ms, kept ${renderer.size()}`;
		log(`grid drawn: ${lastDraw}${thumbnails.errors.length ? `, ${thumbnails.errors.length} failed` : ''}`);
		for (const error of thumbnails.errors) log(`thumbnail failed: ${error}`);
	};

	// Draws the grid; a request while drawing draws once more afterwards.
	const draw = async () => {
		if (drawing) {
			drawAgain = true;
			return;
		}
		drawing = true;
		try {
			do {
				drawAgain = false;
				if (!viewHandle || !gridOnNote) break;
				stale = false;
				try {
					await drawOnce();
				} catch (error) {
					log(`grid draw failed: ${message(error)}`);
					await setHtml(gridErrorHtml(strings, message(error)));
				}
			} while (drawAgain);
		} finally {
			drawing = false;
		}
	};

	const close = async (why: string): Promise<boolean> => {
		log(`grid close (${why})`);
		gridOnNote = null;
		if (!(await isVisible())) return true;
		await setHtml(gridLoadingHtml(strings));
		closing = true;
		try {
			for (let attempt = 1; attempt <= 2; attempt++) {
				await joplin.commands.execute('showEditorPlugin', viewHandle, false);
				await wait(SHOW_WAIT_MS);
				const stillVisible = await isVisible();
				log(`after showEditorPlugin(hide) (attempt ${attempt}): visible=${stillVisible}`);
				if (!stillVisible) return true;
			}
			return false;
		} finally {
			closing = false;
		}
	};

	const openGrid = async (noteId: string) => {
		gridOnNote = noteId;
		await setHtml(gridLoadingHtml(strings));
		await draw();
	};

	const closeAutoOpened = async (why: string, noteId: string) => {
		if (!(await close(why))) {
			log('could not switch back: showing the grid instead');
			await openGrid(noteId);
		}
	};

	const handleShown = async (noteId: string | null, source: 'update' | 'webview') => {
		const visible = await isVisible();
		log(`grid ${source === 'update' ? 'onUpdate' : 'webview shown'} visible=${visible} note=${!noteId ? 'none' : noteId === gridOnNote ? 'grid note' : 'other'}${closing ? ' (closing)' : ''}${stale ? ' (stale)' : ''}`);
		if (!visible || !noteId || closing) return;
		if (gridOnNote) {
			// Already showing the grid: draw the changes made while it was not visible.
			if (stale) await draw();
			return;
		}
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
		log(`grid shown by the toggle editor button (${sinceNoteChange} ms after a note change)`);
		await openGrid(noteId);
	};

	const handleNoteChange = async () => {
		lastNoteChangeAt = Date.now();
		const visible = await isVisible();
		const remembered = viewRememberedAsShown(await globalSetting(SHOWN_EDITOR_VIEWS_SETTING));
		shownAtNoteChange = visible || (remembered === null ? gridOnNote !== null : remembered);
		log(`note changed (visible=${visible}, remembered as shown=${remembered === null ? 'unknown' : remembered}, grid open=${gridOnNote !== null})`);
		if (gridOnNote || visible) {
			await close('note changed');
			// v0.7.1: Joplin may re-open the view after the closing is done; the
			// time is counted from then. Counted from the note change only, a
			// slow closing left too little time and the re-opening was taken
			// for the "toggle editor" button (stage 6 check).
			lastNoteChangeAt = Date.now();
		}
	};

	const openNoteFromCard = async (noteId: string) => {
		log(`card chosen (${noteId === windowNoteId ? 'the current note' : 'another note'})`);
		const closed = await close('card chosen');
		if (!closed) log('the grid is still shown after closing');
		if (noteId !== windowNoteId) await joplin.commands.execute('openNote', noteId);
	};

	await joplin.views.editors.register(VIEW_ID, {
		onSetup: async (handle: string) => {
			if (!handle.endsWith(MAIN_WINDOW_HANDLE_SUFFIX)) {
				log(`grid onSetup for another window: not used (${handle})`);
				return;
			}
			viewHandle = handle;
			setupAt = Date.now();
			log(`grid onSetup (left open at the last exit: ${reopenExpected === null ? 'unknown' : reopenExpected})`);
			await joplin.views.editors.addScript(handle, './webview/grid.css');
			await joplin.views.editors.addScript(handle, './webview/grid.js');
			await joplin.views.editors.onMessage(handle, async (msg: any) => {
				if (!msg) return null;
				switch (msg.type) {
				case 'shown':
					await handleShown(windowNoteId, 'webview');
					break;
				case 'open':
					if (typeof msg.noteId === 'string') await openNoteFromCard(msg.noteId);
					break;
				case 'close':
					await close('close button');
					break;
				case 'refresh':
					await draw();
					break;
				case 'assetFailed':
					log(`plugin asset not loaded: ${msg.name}`);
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
			if (previous !== null && previous !== noteId) void handleNoteChange();
			return !!noteId;
		},
	});

	return {
		show: async () => {
			const noteId = await selectedNoteId();
			if (!noteId) {
				log('grid show: no note selected');
				return 'noNote';
			}
			if (windowNoteId && noteId !== windowNoteId) {
				log('grid show: requested from another window');
				return 'otherWindow';
			}
			// Without a handle, showEditorPlugin would get no view id and show
			// whichever active view comes first.
			if (!viewHandle) {
				log('grid show: the main window\'s view is not set up yet');
				return 'notReady';
			}
			if (await isVisible()) {
				log('grid show: already shown, drawing again');
				gridOnNote = noteId;
				await draw();
				return 'shown';
			}
			gridOnNote = noteId;
			await joplin.commands.execute('showEditorPlugin', viewHandle, true);
			await wait(SHOW_WAIT_MS);
			const visible = await isVisible();
			log(`after showEditorPlugin: visible=${visible}`);
			if (!visible) {
				gridOnNote = null;
				return 'otherWindow';
			}
			await openGrid(noteId);
			return 'shown';
		},
		update: async reasons => {
			if (!gridOnNote) return;
			// v0.7.1: another note was chosen, so the grid is being closed
			// (handleNoteChange). Drawing it now (notes with their bodies,
			// thumbnails) only slowed the closing down (stage 6 check).
			if ((windowNoteId !== null && windowNoteId !== gridOnNote) || closing) {
				log(`grid closing: not drawn (${[...reasons].join(', ')})`);
				return;
			}
			if (!(await isVisible())) {
				log(`grid not visible: not drawn (${[...reasons].join(', ')})`);
				stale = true;
				return;
			}
			await draw();
		},
		timeRefreshNeeded: () => !!gridOnNote && !!settings && (settings.filterMode === 'days' || settings.dateDisplay === 'relative'),
		status: () => ({
			'Grid view handle': viewHandle || 'none',
			'Grid open on note': gridOnNote || 'no',
			'Main window note': windowNoteId || 'none',
			'Grid last draw': lastDraw,
		}),
	};
}
