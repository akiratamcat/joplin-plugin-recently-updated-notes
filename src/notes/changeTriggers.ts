import joplin from 'api';
import { ChangeWatcher } from './changeWatcher';

// Reports Joplin's events to the change watcher (design section 4.2):
// - onNoteChange: comes sooner than `events` for the selected note, so that
//   editing shows up quickly;
// - onSyncComplete: the changes that came with the sync;
// - onNoteSelectionChange: the highlight of the open note (F-5);
// - settings.onChange: the settings in `settingKeys`.
// Joplin has no way to remove these handlers: call this once.
export async function connectChangeTriggers(watcher: ChangeWatcher, settingKeys: string[]): Promise<void> {
	await joplin.workspace.onNoteChange(async () => watcher.notify('notes'));
	await joplin.workspace.onSyncComplete(async () => watcher.notify('sync'));
	await joplin.workspace.onNoteSelectionChange(async () => watcher.notify('selection'));
	await joplin.settings.onChange(async event => {
		if (event.keys.some(key => settingKeys.includes(key))) watcher.notify('settings');
	});
}
