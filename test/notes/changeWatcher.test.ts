import { ChangeReason, ChangeWatcher, POLL_INTERVAL_MS, REFRESH_DELAY_MS, TIME_REFRESH_INTERVAL_MS } from '../../src/notes/changeWatcher';
import { DataApi } from '../../src/notes/noteSource';

// A fake data API with a change list (`events`) and notebooks.
class FakeData implements DataApi {
	public events: any[] = [];
	public folders: any[] = [{ id: 'f1', title: 'Work', parent_id: '' }];
	public fail = false;
	public calls: string[] = [];

	public async get(path: string[], query: any = {}) {
		this.calls.push(path[0]);
		if (this.fail) throw new Error('data API error');
		if (path[0] === 'events') {
			if (query.cursor === undefined) return { cursor: String(this.events.length), items: [], has_more: false };
			const start = Number(query.cursor);
			const items = this.events.slice(start, start + 2);
			const end = start + items.length;
			return { cursor: String(end), items, has_more: end < this.events.length };
		}
		if (path[0] === 'folders') return { items: this.folders, has_more: false };
		throw new Error(`unexpected path ${path}`);
	}
}

function setup(timeRefreshNeeded = () => false) {
	const data = new FakeData();
	const calls: ChangeReason[][] = [];
	const logs: string[] = [];
	let listenerDelayMs = 0;
	const watcher = new ChangeWatcher({
		data,
		listener: async reasons => {
			calls.push([...reasons].sort());
			if (listenerDelayMs) await new Promise(resolve => setTimeout(resolve, listenerDelayMs));
		},
		timeRefreshNeeded,
		log: text => logs.push(text),
	});
	return { data, calls, logs, watcher, setListenerDelay: (ms: number) => { listenerDelayMs = ms; } };
}

beforeEach(() => {
	jest.useFakeTimers();
});

afterEach(() => {
	jest.useRealTimers();
});

describe('merging the reasons', () => {
	test('reasons within 300 ms make one call', async () => {
		const { watcher, calls } = setup();
		watcher.notify('notes');
		await jest.advanceTimersByTimeAsync(200);
		watcher.notify('selection');
		watcher.notify('notes');
		await jest.advanceTimersByTimeAsync(REFRESH_DELAY_MS - 1);
		expect(calls).toEqual([]);
		await jest.advanceTimersByTimeAsync(1);
		expect(calls).toEqual([['notes', 'selection']]);
	});

	test('a reason that comes while the listener runs gives one more call afterwards', async () => {
		const { watcher, calls, setListenerDelay } = setup();
		setListenerDelay(1000);
		watcher.notify('notes');
		await jest.advanceTimersByTimeAsync(REFRESH_DELAY_MS + 100);
		expect(calls).toEqual([['notes']]);
		watcher.notify('sync');
		await jest.advanceTimersByTimeAsync(REFRESH_DELAY_MS);
		watcher.notify('settings');
		await jest.advanceTimersByTimeAsync(REFRESH_DELAY_MS);
		expect(calls).toEqual([['notes']]);
		await jest.advanceTimersByTimeAsync(1000);
		expect(calls).toEqual([['notes'], ['settings', 'sync']]);
	});

	test('refreshNow calls at once, with the reasons waiting', async () => {
		const { watcher, calls } = setup();
		watcher.notify('notes');
		await watcher.refreshNow();
		expect(calls).toEqual([['manual', 'notes']]);
		await jest.advanceTimersByTimeAsync(REFRESH_DELAY_MS * 2);
		expect(calls).toHaveLength(1);
	});

	test('a listener error is logged, and later reasons still call it', async () => {
		const logs: string[] = [];
		let count = 0;
		const watcher = new ChangeWatcher({
			data: new FakeData(),
			listener: async () => {
				count++;
				if (count === 1) throw new Error('draw failed');
			},
			log: text => logs.push(text),
		});
		await watcher.refreshNow();
		await watcher.refreshNow();
		expect(count).toBe(2);
		expect(logs).toContain('listener failed: draw failed');
	});
});

describe('checking events and notebooks', () => {
	test('the first check only takes the cursor; note changes after it are reported', async () => {
		const { watcher, data, calls } = setup();
		data.events.push({ item_type: 1 });
		await watcher.poll();
		expect(watcher.cursor()).toBe('1');
		await jest.advanceTimersByTimeAsync(REFRESH_DELAY_MS);
		expect(calls).toEqual([]);

		data.events.push({ item_type: 1 }, { item_type: 1 }, { item_type: 1 });
		await watcher.poll();
		expect(watcher.cursor()).toBe('4');
		await jest.advanceTimersByTimeAsync(REFRESH_DELAY_MS);
		expect(calls).toEqual([['notes']]);
	});

	test('no change: no call', async () => {
		const { watcher, calls } = setup();
		await watcher.poll();
		await watcher.poll();
		await jest.advanceTimersByTimeAsync(REFRESH_DELAY_MS);
		expect(calls).toEqual([]);
	});

	test('a renamed or moved notebook is found by comparing the notebooks', async () => {
		const { watcher, data, calls } = setup();
		await watcher.poll();
		data.folders = [{ id: 'f1', title: 'Office', parent_id: '' }];
		await watcher.poll();
		await jest.advanceTimersByTimeAsync(REFRESH_DELAY_MS);
		expect(calls).toEqual([['notebooks']]);
		data.folders = [{ id: 'f1', title: 'Office', parent_id: 'f0' }, { id: 'f0', title: 'Top', parent_id: '' }];
		await watcher.poll();
		await jest.advanceTimersByTimeAsync(REFRESH_DELAY_MS);
		expect(calls).toEqual([['notebooks'], ['notebooks']]);
	});

	test('a failed check is logged and tried again next time', async () => {
		const { watcher, data, calls, logs } = setup();
		data.fail = true;
		await watcher.poll();
		expect(watcher.cursor()).toBeNull();
		expect(logs).toEqual(['events check failed: data API error', 'notebooks check failed: data API error']);
		data.fail = false;
		await watcher.poll();
		expect(watcher.cursor()).toBe('0');
		data.events.push({ item_type: 1 });
		await watcher.poll();
		await jest.advanceTimersByTimeAsync(REFRESH_DELAY_MS);
		expect(calls).toEqual([['notes']]);
	});

	test('start checks every 3 seconds; stop ends it', async () => {
		const { watcher, data, calls } = setup();
		watcher.start();
		await jest.advanceTimersByTimeAsync(0);
		data.events.push({ item_type: 1 });
		await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS + REFRESH_DELAY_MS);
		expect(calls).toEqual([['notes']]);
		watcher.stop();
		data.events.push({ item_type: 1 });
		const before = data.calls.length;
		await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 3);
		expect(data.calls.length).toBe(before);
		expect(calls).toHaveLength(1);
	});
});

describe('every minute', () => {
	test('only when asked', async () => {
		let needed = false;
		const { watcher, calls } = setup(() => needed);
		watcher.start();
		await jest.advanceTimersByTimeAsync(TIME_REFRESH_INTERVAL_MS + REFRESH_DELAY_MS);
		expect(calls).toEqual([]);
		needed = true;
		await jest.advanceTimersByTimeAsync(TIME_REFRESH_INTERVAL_MS);
		expect(calls).toEqual([['time']]);
		watcher.stop();
	});
});
