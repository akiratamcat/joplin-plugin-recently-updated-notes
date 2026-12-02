// Prototype v0.1.0 (docs/03_test/prototype.md): a shared record of what
// happened, so the user can copy it with "[試作] 状態をコピー" and paste it
// into evidence/prototype/ when a check does not go as expected.

export interface LogEntry {
	at: number;
	area: 'panel' | 'grid' | 'render' | 'notes' | 'test';
	text: string;
}

const MAX_ENTRIES = 300;
const entries: LogEntry[] = [];

export function log(area: LogEntry['area'], text: string): void {
	entries.push({ at: Date.now(), area, text });
	if (entries.length > MAX_ENTRIES) entries.splice(0, entries.length - MAX_ENTRIES);
	console.debug(`Recently Updated Notes [${area}] ${text}`);
}

export function recentEntries(area: LogEntry['area'] | null, count: number): LogEntry[] {
	const list = area ? entries.filter(e => e.area === area) : entries;
	return list.slice(-count);
}

export function timeLabel(ms: number): string {
	const d = new Date(ms);
	const pad = (n: number, w = 2) => String(n).padStart(w, '0');
	return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
}

export function statusText(extra: Record<string, string>): string {
	const lines: string[] = [];
	lines.push('Recently Updated Notes prototype v0.1.0 status');
	lines.push(`Copied at: ${new Date().toISOString()}`);
	for (const key of Object.keys(extra)) lines.push(`${key}: ${extra[key]}`);
	lines.push('');
	lines.push('Recent events:');
	for (const e of entries) lines.push(`${timeLabel(e.at)} [${e.area}] ${e.text}`);
	return lines.join('\n');
}

export function escapeHtml(text: string): string {
	return String(text)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}
