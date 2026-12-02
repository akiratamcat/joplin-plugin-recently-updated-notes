// Dates of the notes (design section 4.5). The absolute dates are copied from
// Note History Diff (src/ui/dateFormat.ts, same author, MIT): they follow
// Joplin's "Date format" and "Time format" settings (Options > General).
// Joplin uses moment.js formats; its choices are made of the tokens below only
// (DD/MM/YYYY, YYMMDD, h:mm A, HH.mm, ...). Relative times are new. This file
// does not use the Joplin API, so that it can be tested with jest.

export interface DateTimeFormat {
	// Joplin's `dateFormat` and `timeFormat` settings, or null when unknown.
	date: string | null;
	time: string | null;
}

const TOKENS = /YYYY|YY|MM|DD|HH|hh|h|mm|ss|A|a/g;

function pad(value: number): string {
	return value < 10 ? `0${value}` : String(value);
}

// Formats `ms` (local time) with a moment.js-style format string.
export function formatWithPattern(ms: number, pattern: string): string {
	const d = new Date(ms);
	const hours = d.getHours();
	const hours12 = hours % 12 === 0 ? 12 : hours % 12;
	return pattern.replace(TOKENS, token => {
		switch (token) {
		case 'YYYY': return String(d.getFullYear());
		case 'YY': return pad(d.getFullYear() % 100);
		case 'MM': return pad(d.getMonth() + 1);
		case 'DD': return pad(d.getDate());
		case 'HH': return pad(hours);
		case 'hh': return pad(hours12);
		case 'h': return String(hours12);
		case 'mm': return pad(d.getMinutes());
		case 'ss': return pad(d.getSeconds());
		case 'A': return hours < 12 ? 'AM' : 'PM';
		case 'a': return hours < 12 ? 'am' : 'pm';
		default: return token;
		}
	});
}

// Date and time in Joplin's formats; falls back to the format of `locale`
// (a BCP 47 tag; undefined: the system's) when the settings could not be read.
export function formatDateTime(ms: number, format: DateTimeFormat, locale: string | undefined): string {
	if (!format.date || !format.time) return new Date(ms).toLocaleString(locale);
	return `${formatWithPattern(ms, format.date)} ${formatWithPattern(ms, format.time)}`;
}

// Date only, in Joplin's date format (or the format of `locale`).
export function formatDate(ms: number, format: DateTimeFormat, locale: string | undefined): string {
	if (!format.date) return new Date(ms).toLocaleDateString(locale);
	return formatWithPattern(ms, format.date);
}

// The setting "Date display" (design section 3.1).
export type DateDisplay = 'relative' | 'absolute';

export interface DateTexts {
	// BCP 47 tag of Joplin's language; undefined: English for relative times,
	// the system's format for dates.
	locale: string | undefined;
	// "Just now" in Joplin's language (gettext).
	justNow: string;
}

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function startOfDay(ms: number): number {
	const d = new Date(ms);
	return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

// Calendar days from the day of `earlier` to the day of `later` (local
// time): 0 on the same day, 1 for yesterday. Rounded, because a day with a
// daylight saving change is 23 or 25 hours long.
export function calendarDaysBetween(earlier: number, later: number): number {
	return Math.round((startOfDay(later) - startOfDay(earlier)) / DAY);
}

// Relative time (design section 4.5): "Just now" under a minute, then
// minutes and hours ago, then "yesterday" and "N days ago" counted by
// calendar days, and from 7 days on the date only. Times in the future
// (clocks of other devices) are "Just now".
export function formatRelative(ms: number, now: number, format: DateTimeFormat, texts: DateTexts): string {
	const elapsed = now - ms;
	if (elapsed < MINUTE) return texts.justNow;
	const relative = new Intl.RelativeTimeFormat(texts.locale || 'en', { numeric: 'auto' });
	if (elapsed < HOUR) return relative.format(-Math.floor(elapsed / MINUTE), 'minute');
	if (elapsed < DAY) return relative.format(-Math.floor(elapsed / HOUR), 'hour');
	const days = calendarDaysBetween(ms, now);
	if (days < 7) return relative.format(-days, 'day');
	return formatDate(ms, format, texts.locale);
}

export interface NoteDate {
	text: string;
	// Shown on hover: the date and time, when `text` is relative; else null.
	title: string | null;
}

// The date of a note in the list and the grid (requirements F-4).
export function formatNoteDate(ms: number, now: number, display: DateDisplay, format: DateTimeFormat, texts: DateTexts): NoteDate {
	const absolute = formatDateTime(ms, format, texts.locale);
	if (display === 'absolute') return { text: absolute, title: null };
	return { text: formatRelative(ms, now, format, texts), title: absolute };
}
