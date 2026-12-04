import joplin from 'api';
import { MenuItemLocation, ToastType, ToolbarButtonLocation } from 'api/types';
import { Grid, registerGrid, ShowResult } from './gridController';
import { log } from './log';
import { ChangeWatcher } from './notes/changeWatcher';
import { connectChangeTriggers } from './notes/changeTriggers';
import { createListPanel, ListPanel } from './panelController';
import { GRID_COLOR_KEYS, GRID_KEYS, loadStrings, LIST_KEYS, PANEL_COLOR_KEYS, PANEL_KEYS, readSettings, registerSettings } from './settings';

// Starts the plugin (design section 5): the settings, the list panel (2.1),
// the grid (2.2), the change watcher that updates both (4.2), and the entry
// points (2.3, D-6).

// Command names: users may give them keyboard shortcuts, so keep them.
const SHOW_GRID_COMMAND = 'recentlyUpdatedNotes.showGrid';
const TOGGLE_PANEL_COMMAND = 'recentlyUpdatedNotes.togglePanel';

joplin.plugins.register({
	onStart: async function() {
		const strings = await loadStrings();
		await registerSettings(strings);

		let panel: ListPanel | null = null;
		let grid: Grid | null = null;
		const updateView = async (name: string, update: () => Promise<void>) => {
			// One failing must not keep the other from drawing.
			try {
				await update();
			} catch (error) {
				log('notes', `${name} update failed: ${error && error.message ? error.message : error}`);
			}
		};
		const watcher = new ChangeWatcher({
			data: joplin.data,
			listener: async reasons => {
				log('notes', `update: ${[...reasons].join(', ')}`);
				if (panel) await updateView('panel', () => panel!.update(reasons));
				if (grid) await updateView('grid', () => grid!.update(reasons));
			},
			timeRefreshNeeded: () => (!!panel && panel.timeRefreshNeeded()) || (!!grid && grid.timeRefreshNeeded()),
			log: text => log('notes', text),
		});
		panel = await createListPanel({
			strings,
			requestRefresh: reason => watcher.refreshNow(reason),
			log: text => log('panel', text),
		});
		grid = await registerGrid({ strings, log: text => log('grid', text) });
		await connectChangeTriggers(watcher, [...LIST_KEYS, ...PANEL_KEYS, ...PANEL_COLOR_KEYS, ...GRID_KEYS, ...GRID_COLOR_KEYS]);
		watcher.start();
		await watcher.refreshNow('manual');

		// Why the grid was not shown (design 2.3): the window and the view stay
		// as they are.
		const showMessages: Record<Exclude<ShowResult, 'shown'>, string> = {
			noNote: strings.gridNeedsNote,
			otherWindow: strings.gridMainWindowOnly,
			notReady: strings.gridNotReady,
		};

		await joplin.commands.register({
			name: SHOW_GRID_COMMAND,
			label: strings.showGridCommand,
			iconName: 'fas fa-th-large',
			execute: async () => {
				const result = await grid!.show();
				if (result === 'shown') return;
				try {
					await joplin.views.dialogs.showToast({ message: showMessages[result], type: ToastType.Info, duration: 4000 });
				} catch (error) {
					log('grid', `toast failed: ${error}`);
				}
			},
		});

		await joplin.commands.register({
			name: TOGGLE_PANEL_COMMAND,
			label: strings.togglePanelCommand,
			iconName: 'fas fa-list',
			execute: async () => {
				await panel!.toggle();
			},
		});

		// Tools > Recently Updated Notes: both commands.
		await joplin.views.menus.create('recentlyUpdatedNotes.toolsMenu', strings.pluginName, [
			{ commandName: SHOW_GRID_COMMAND },
			{ commandName: TOGGLE_PANEL_COMMAND },
		], MenuItemLocation.Tools);
		// View: the panel, where other panel plugins put theirs.
		await joplin.views.menuItems.create('recentlyUpdatedNotes.togglePanelViewMenu', TOGGLE_PANEL_COMMAND, MenuItemLocation.View);
		// The note toolbar: the grid, next to Note History Diff's button. Only
		// when the setting is on (U-28): a button cannot be removed, so a change
		// of the setting is applied when Joplin starts again.
		if ((await readSettings()).showToolbarButton) {
			await joplin.views.toolbarButtons.create('recentlyUpdatedNotes.showGridButton', SHOW_GRID_COMMAND, ToolbarButtonLocation.NoteToolbar);
		} else {
			log('notes', 'toolbar button off');
		}

		log('notes', 'plugin started');
	},
});
