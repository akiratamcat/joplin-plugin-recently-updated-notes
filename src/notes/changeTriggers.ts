import joplin from 'api';
import { readDateTimeFormat } from '../settings';
import { ChangeWatcher, POLL_INTERVAL_MS } from './changeWatcher';

// Reports Joplin's events to the change watcher (design section 4.2):
// - onNoteChange: comes sooner than `events` for the selected note, so that
//   editing shows up quickly;
// - onSyncComplete: the changes that came with the sync;
// - onNoteSelectionChange: the highlight of the open note (F-5);
// - settings.onChange: the settings in `settingKeys`;
// - Joplin's date and time formats, read every 3 seconds and compared with
//   the last time: settings.onChange only reports the plugin's own settings
//   (JoplinSettings.onChange filters the keys by the plugin's prefix).
// Joplin has no way to remove these handlers: call this once.
export async function connectChangeTriggers(watcher: ChangeWatcher, settingKeys: string[]): Promise<void> {
	await joplin.workspace.onNoteChange(async () => watcher.notify('notes'));
	await joplin.workspace.onSyncComplete(async () => watcher.notify('sync'));
	await joplin.workspace.onNoteSelectionChange(async () => watcher.notify('selection'));
	await joplin.settings.onChange(async event => {
		if (event.keys.some(key => settingKeys.includes(key))) watcher.notify('settings');
	});

	const formatSignature = async () => JSON.stringify(await readDateTimeFormat());
	let lastFormat = await formatSignature();
	setInterval(async () => {
		const format = await formatSignature();
		if (format === lastFormat) return;
		lastFormat = format;
		watcher.notify('settings');
	}, POLL_INTERVAL_MS);
}
