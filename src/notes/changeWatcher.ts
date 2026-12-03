import { DataApi, fetchFolders, foldersSignature } from './noteSource';

// Watches for what should update the list and the grid (design section 4.2)
// and merges it into one call of the listener:
// - the data API's change list (`events`), checked every 3 seconds: notes
//   created, changed, deleted or moved (prototype P5);
// - the notebooks, read on the same check and compared with the last time,
//   because `events` has no notebook changes (P5);
// - every minute, when asked (`timeRefreshNeeded`): notes drop out of the
//   "within N days" filter, and relative dates ("5 minutes ago") change;
// - anything else reported with notify(): Joplin's events (changeTriggers.ts),
//   a setting changed, the refresh button.
// Reasons are gathered for 300 ms and passed to the listener once. If they come
// while the listener runs, it runs once more afterwards.
// The data API is passed in, so that this file can be tested with jest.

export type ChangeReason =
	// A note changed (`events`, or onNoteChange for the selected note).
	| 'notes'
	| 'notebooks'
	| 'sync'
	// Another note was opened: only the highlight changes.
	| 'selection'
	| 'time'
	| 'settings'
	// The refresh button, or the first drawing.
	| 'manual'
	// A hidden view became visible and has changes to show (design D-12).
	| 'shown';

export type ChangeListener = (reasons: Set<ChangeReason>) => Promise<void>;

export interface ChangeWatcherOptions {
	data: DataApi;
	listener: ChangeListener;
	// Whether the list must be drawn again every minute.
	timeRefreshNeeded?: () => boolean;
	log?: (text: string) => void;
}

export const POLL_INTERVAL_MS = 3000;
export const TIME_REFRESH_INTERVAL_MS = 60 * 1000;
export const REFRESH_DELAY_MS = 300;
const NOTE_ITEM_TYPE = 1;
const FOLDER_ITEM_TYPE = 2;

export class ChangeWatcher {
	private readonly data: DataApi;
	private readonly listener: ChangeListener;
	private readonly timeRefreshNeeded: () => boolean;
	private readonly log: (text: string) => void;

	private pending = new Set<ChangeReason>();
	private delayTimer: ReturnType<typeof setTimeout> | null = null;
	private running = false;
	private runAgain = false;

	private eventsCursor: string | null = null;
	private folders: string | null = null;
	private polling = false;
	private intervals: ReturnType<typeof setInterval>[] = [];

	public constructor(options: ChangeWatcherOptions) {
		this.data = options.data;
		this.listener = options.listener;
		this.timeRefreshNeeded = options.timeRefreshNeeded || (() => false);
		this.log = options.log || (() => {});
	}

	// Starts the checks every 3 seconds and every minute. The first check only
	// takes the current state (the events cursor and the notebooks).
	public start(): void {
		if (this.intervals.length) return;
		this.intervals.push(setInterval(() => void this.poll(), POLL_INTERVAL_MS));
		this.intervals.push(setInterval(() => this.tick(), TIME_REFRESH_INTERVAL_MS));
		void this.poll();
	}

	public stop(): void {
		for (const interval of this.intervals) clearInterval(interval);
		this.intervals = [];
		if (this.delayTimer) clearTimeout(this.delayTimer);
		this.delayTimer = null;
	}

	// Calls the listener after 300 ms, with every reason reported until then.
	public notify(reason: ChangeReason): void {
		this.pending.add(reason);
		if (this.delayTimer) clearTimeout(this.delayTimer);
		this.delayTimer = setTimeout(() => {
			this.delayTimer = null;
			void this.flush();
		}, REFRESH_DELAY_MS);
	}

	// Calls the listener now (the refresh button), with the reasons waiting.
	public async refreshNow(reason: ChangeReason = 'manual'): Promise<void> {
		this.pending.add(reason);
		if (this.delayTimer) clearTimeout(this.delayTimer);
		this.delayTimer = null;
		await this.flush();
	}

	private async flush(): Promise<void> {
		if (this.running) {
			this.runAgain = true;
			return;
		}
		this.running = true;
		try {
			do {
				this.runAgain = false;
				const reasons = this.pending;
				this.pending = new Set();
				if (!reasons.size) continue;
				try {
					await this.listener(reasons);
				} catch (error) {
					this.log(`listener failed: ${message(error)}`);
				}
			} while (this.runAgain || this.pending.size);
		} finally {
			this.running = false;
		}
	}

	private tick(): void {
		if (this.timeRefreshNeeded()) this.notify('time');
	}

	// One check of `events` and of the notebooks. A failure (data API error) is
	// logged, and the next check tries again. Exposed for the tests.
	public async poll(): Promise<void> {
		if (this.polling) return;
		this.polling = true;
		try {
			await this.pollEvents();
			await this.pollFolders();
		} finally {
			this.polling = false;
		}
	}

	private async pollEvents(): Promise<void> {
		try {
			if (this.eventsCursor === null) {
				const first = await this.data.get(['events'], {});
				if (first && first.cursor !== undefined && first.cursor !== null) this.eventsCursor = String(first.cursor);
				return;
			}
			let notes = 0;
			let notebooks = 0;
			let hasMore = true;
			while (hasMore) {
				const response = await this.data.get(['events'], { cursor: this.eventsCursor });
				for (const item of response.items || []) {
					if (item.item_type === NOTE_ITEM_TYPE) notes++;
					else if (item.item_type === FOLDER_ITEM_TYPE) notebooks++;
				}
				if (response.cursor !== undefined && response.cursor !== null) this.eventsCursor = String(response.cursor);
				hasMore = !!response.has_more;
			}
			if (notes) this.notify('notes');
			if (notebooks) this.notify('notebooks');
			if (notes || notebooks) this.log(`events: ${notes} note change(s), ${notebooks} notebook change(s)`);
		} catch (error) {
			this.log(`events check failed: ${message(error)}`);
		}
	}

	private async pollFolders(): Promise<void> {
		try {
			const signature = foldersSignature(await fetchFolders(this.data));
			if (this.folders !== null && signature !== this.folders) {
				this.log('notebooks changed');
				this.notify('notebooks');
			}
			this.folders = signature;
		} catch (error) {
			this.log(`notebooks check failed: ${message(error)}`);
		}
	}

	// The events cursor (for the tests).
	public cursor(): string | null {
		return this.eventsCursor;
	}
}

function message(error: any): string {
	return error && error.message ? error.message : String(error);
}
