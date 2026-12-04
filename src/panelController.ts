import joplin from 'api';
import { ChangeReason } from './notes/changeWatcher';
import { fetchFolders, fetchRecentNotes } from './notes/noteSource';
import { readDateTimeFormat, readSettings } from './settings';
import { listFilterFrom, Settings } from './settingsSpec';
import { escapeHtml } from './ui/html';
import { Strings } from './ui/i18n';
import { listHtml } from './ui/listView';

// The list panel (design section 2.1): creates it, draws it when the change
// watcher asks, and handles the clicks in it. While the panel is hidden it is
// not drawn: it is marked, and drawn when it is shown again (D-12).
// Joplin has no event for that. A hidden panel stays in the page with
// "display: none" (ResizableLayout), where the page's own observers may not
// run, so the page's "shown" message alone did not work (stage 5 check). While
// there are changes not drawn, the plugin also checks every second whether
// the panel is visible.

// Same ID as the prototype's panel, so that Joplin keeps its place and whether
// it was shown.
const PANEL_ID = 'recentPanel';
const VISIBILITY_CHECK_MS = 1000;

export interface PanelOptions {
	strings: Strings;
	// Asks the change watcher to draw now (the refresh button, the panel shown).
	requestRefresh: (reason: ChangeReason) => Promise<void>;
	log: (text: string) => void;
}

export interface ListPanel {
	// Called by the change watcher.
	update(reasons: Set<ChangeReason>): Promise<void>;
	toggle(): Promise<void>;
	// Whether the list must be drawn again every minute: the "within N days"
	// filter, or relative dates.
	timeRefreshNeeded(): boolean;
}

async function selectedNoteId(): Promise<string | null> {
	try {
		const ids = await joplin.workspace.selectedNoteIds();
		return ids && ids.length ? ids[0] : null;
	} catch (error) {
		return null;
	}
}

export async function createListPanel(options: PanelOptions): Promise<ListPanel> {
	const { strings, requestRefresh, log } = options;
	const handle = await joplin.views.panels.create(PANEL_ID);
	await joplin.views.panels.addScript(handle, './webview/panel.css');
	await joplin.views.panels.addScript(handle, './webview/panel.js');
	// The page and its script must exist even before the first drawing, to
	// tell when the panel is shown.
	await joplin.views.panels.setHtml(handle, `<div class="rn-panel"><div class="rn-header"><span class="rn-heading">${escapeHtml(strings.panelHeading)}</span></div></div>`);

	let settings: Settings | null = null;
	// Changes not drawn because the panel was hidden.
	let stale = true;
	let visibilityTimer: ReturnType<typeof setInterval> | null = null;

	const isVisible = async () => {
		try {
			return await joplin.views.panels.visible(handle);
		} catch (error) {
			return true;
		}
	};

	const draw = async () => {
		settings = await readSettings();
		const now = Date.now();
		const filter = listFilterFrom(settings, now);
		const [{ notes, more }, folders, currentId, dateFormat] = await Promise.all([
			fetchRecentNotes(joplin.data, filter, false),
			fetchFolders(joplin.data),
			selectedNoteId(),
			readDateTimeFormat(),
		]);
		await joplin.views.panels.setHtml(handle, listHtml({
			notes,
			more,
			folders,
			currentId,
			limit: filter.limit,
			days: filter.days,
			dateDisplay: settings.dateDisplay,
			dateFormat,
			now,
			fontSizes: settings.panel,
			colors: settings.panelColors,
		}, strings));
		log(`panel drawn: ${notes.length} notes${more ? ' (more)' : ''}, dates ${settings.dateDisplay}, filter ${settings.filterMode}`);
	};

	const stopVisibilityCheck = () => {
		if (visibilityTimer) clearInterval(visibilityTimer);
		visibilityTimer = null;
	};

	const markStale = () => {
		stale = true;
		if (visibilityTimer) return;
		visibilityTimer = setInterval(async () => {
			if (!stale) {
				stopVisibilityCheck();
			} else if (await isVisible()) {
				stopVisibilityCheck();
				log('panel shown: drawing the changes');
				await requestRefresh('shown');
			}
		}, VISIBILITY_CHECK_MS);
	};

	await joplin.views.panels.onMessage(handle, async (message: any) => {
		if (!message) return null;
		if (message.type === 'refresh') {
			await requestRefresh('manual');
		} else if (message.type === 'open' && typeof message.noteId === 'string') {
			await joplin.commands.execute('openNote', message.noteId);
		} else if (message.type === 'shown' && stale) {
			await requestRefresh('shown');
		}
		return null;
	});

	return {
		update: async reasons => {
			if (!(await isVisible())) {
				log(`panel hidden: not drawn (${[...reasons].join(', ')})`);
				markStale();
				return;
			}
			stale = false;
			stopVisibilityCheck();
			try {
				await draw();
			} catch (error) {
				// Drawn again on the next change, or when shown.
				markStale();
				throw error;
			}
		},
		toggle: async () => {
			await joplin.views.panels.show(handle, !(await isVisible()));
		},
		timeRefreshNeeded: () => !!settings && (settings.filterMode === 'days' || settings.dateDisplay === 'relative'),
	};
}
