import joplin from 'api';
import { MenuItemLocation, ToastType } from 'api/types';
import { registerGridView } from './prototype/grid';
import { log, statusText } from './prototype/log';
import { loadStrings, LIST_KEYS, PANEL_KEYS, registerSettings } from './settings';
import { ChangeWatcher } from './notes/changeWatcher';
import { connectChangeTriggers } from './notes/changeTriggers';
import { createListPanel, ListPanel } from './panelController';
import { createTestNotes } from './prototype/testNotes';

// Prototype v0.1.0: commands for the checks in docs/03_test/prototype.md.

joplin.plugins.register({
	onStart: async function() {
		const strings = await loadStrings();
		await registerSettings(strings);
		// v0.6.0: the production panel (design section 2.1), updated by the
		// change watcher (section 4.2). The grid is still the prototype's.
		let panel: ListPanel | null = null;
		const watcher = new ChangeWatcher({
			data: joplin.data,
			listener: async reasons => {
				log('panel', `update: ${[...reasons].join(', ')}`);
				if (panel) await panel.update(reasons);
			},
			timeRefreshNeeded: () => !!panel && panel.timeRefreshNeeded(),
			log: text => log('notes', text),
		});
		panel = await createListPanel({
			strings,
			requestRefresh: reason => watcher.refreshNow(reason),
			log: text => log('panel', text),
		});
		await connectChangeTriggers(watcher, [...LIST_KEYS, ...PANEL_KEYS]);
		watcher.start();
		await watcher.refreshNow('manual');
		const grid = await registerGridView();

		await joplin.commands.register({
			name: 'recentNotesProtoShowGrid',
			label: '[試作] グリッドを表示',
			execute: async () => {
				await grid.show();
			},
		});

		await joplin.commands.register({
			name: 'recentNotesProtoTogglePanel',
			label: '[試作] パネルの表示を切り替え',
			execute: async () => {
				await panel!.toggle();
			},
		});

		await joplin.commands.register({
			name: 'recentNotesProtoCreateTestNotes',
			label: '[試作] テスト用ノートを作る',
			execute: async () => {
				try {
					const message = await createTestNotes();
					await joplin.views.dialogs.showToast({ message, type: ToastType.Success, duration: 6000 });
				} catch (error) {
					log('test', `failed: ${error && error.message ? error.message : error}`);
					await joplin.views.dialogs.showToast({ message: `テスト用ノートを作れませんでした：${error}`, type: ToastType.Error, duration: 6000 });
				}
			},
		});

		await joplin.commands.register({
			name: 'recentNotesProtoCopyStatus',
			label: '[試作] 状態をコピー',
			execute: async () => {
				let version = 'unknown';
				try {
					const info = await joplin.versionInfo();
					version = `${info.version} (${info.platform})`;
				} catch (error) {
					// Older Joplin: not available.
				}
				let isolate = 'unknown';
				try {
					isolate = String(await joplin.settings.globalValue('featureFlag.plugins.isolatePluginWebViews'));
				} catch (error) {
					// Not readable.
				}
				const text = statusText({
					'Joplin': version,
					'isolatePluginWebViews': isolate,
					'Events cursor': watcher.cursor() || 'none',
					...grid.status(),
				});
				await joplin.clipboard.writeText(text);
				await joplin.views.dialogs.showToast({ message: '状態をクリップボードにコピーしました（試作）', type: ToastType.Success, duration: 3000 });
			},
		});

		await joplin.views.menus.create('recentNotesProtoMenu', '[試作] Recently Updated Notes', [
			{ commandName: 'recentNotesProtoShowGrid' },
			{ commandName: 'recentNotesProtoTogglePanel' },
			{ commandName: 'recentNotesProtoCreateTestNotes' },
			{ commandName: 'recentNotesProtoCopyStatus' },
		], MenuItemLocation.Tools);

		log('grid', 'plugin started');
	},
});
