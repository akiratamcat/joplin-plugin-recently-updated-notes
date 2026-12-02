import joplin from 'api';
import { MenuItemLocation, ToastType } from 'api/types';
import { registerGridView } from './prototype/grid';
import { log, statusText } from './prototype/log';
import { registerListPanel } from './prototype/panel';
import { loadStrings, registerSettings } from './settings';
import { createTestNotes } from './prototype/testNotes';

// Prototype v0.1.0: commands for the checks in docs/03_test/prototype.md.

joplin.plugins.register({
	onStart: async function() {
		const strings = await loadStrings();
		await registerSettings(strings);
		const panel = await registerListPanel();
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
				await panel.toggle();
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
					...panel.status(),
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
