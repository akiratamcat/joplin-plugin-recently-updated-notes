import { calendarDaysBetween, formatDate, formatDateTime, formatNoteDate, formatRelative, formatWithPattern } from '../../src/ui/dateFormat';

// Local times, so that the tests do not depend on the time zone.
const at = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) => new Date(y, mo - 1, d, h, mi, s).getTime();

const NOW = at(2026, 12, 2, 12, 0);
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const joplinFormat = { date: 'YYYY-MM-DD', time: 'HH:mm' };
const unknownFormat = { date: null, time: null };
const en = { locale: undefined, justNow: 'Just now' };
const ja = { locale: 'ja', justNow: 'たった今' };

describe('absolute dates (Joplin\'s formats)', () => {
	const ms = at(2026, 3, 7, 15, 4, 9);

	test.each([
		['DD/MM/YYYY', '07/03/2026'],
		['MM/DD/YYYY', '03/07/2026'],
		['YYYY-MM-DD', '2026-03-07'],
		['DD.MM.YYYY', '07.03.2026'],
		['YYMMDD', '260307'],
		['HH:mm', '15:04'],
		['h:mm A', '3:04 PM'],
		['hh:mm a', '03:04 pm'],
		['HH.mm.ss', '15.04.09'],
	])('%s -> %s', (pattern, expected) => {
		expect(formatWithPattern(ms, pattern)).toBe(expected);
	});

	test('midnight and noon in 12-hour time', () => {
		expect(formatWithPattern(at(2026, 1, 1, 0, 5), 'h:mm A')).toBe('12:05 AM');
		expect(formatWithPattern(at(2026, 1, 1, 12, 5), 'h:mm A')).toBe('12:05 PM');
	});

	test('date and time', () => {
		expect(formatDateTime(ms, joplinFormat, undefined)).toBe('2026-03-07 15:04');
		expect(formatDate(ms, joplinFormat, undefined)).toBe('2026-03-07');
	});

	test('the language\'s format when Joplin\'s settings could not be read', () => {
		expect(formatDateTime(ms, unknownFormat, 'en-US')).toBe(new Date(ms).toLocaleString('en-US'));
		expect(formatDate(ms, unknownFormat, 'ja')).toBe(new Date(ms).toLocaleDateString('ja'));
	});
});

describe('calendarDaysBetween', () => {
	test.each([
		[at(2026, 12, 2, 0, 0), 0],
		[at(2026, 12, 1, 23, 59), 1],
		[at(2026, 12, 1, 0, 0), 1],
		[at(2026, 11, 30, 23, 0), 2],
		[at(2026, 11, 25, 12, 0), 7],
	])('%p -> %p', (ms, expected) => {
		expect(calendarDaysBetween(ms, NOW)).toBe(expected);
	});
});

describe('formatRelative', () => {
	test.each([
		[NOW, 'Just now'],
		[NOW - 59 * 1000, 'Just now'],
		[NOW + 5 * MINUTE, 'Just now'],
		[NOW - MINUTE, '1 minute ago'],
		[NOW - 59 * MINUTE, '59 minutes ago'],
		[NOW - HOUR, '1 hour ago'],
		[NOW - 23 * HOUR - 59 * MINUTE, '23 hours ago'],
		[NOW - 24 * HOUR, 'yesterday'],
		[at(2026, 11, 30, 23, 0), '2 days ago'],
		[at(2026, 11, 26, 0, 0), '6 days ago'],
		[at(2026, 11, 25, 23, 59), '2026-11-25'],
		[at(2026, 1, 1, 9, 0), '2026-01-01'],
	])('%p -> %p (English)', (ms, expected) => {
		expect(formatRelative(ms, NOW, joplinFormat, en)).toBe(expected);
	});

	test('more than 24 hours ago is counted by calendar days: 2 days ago, not yesterday', () => {
		const now = at(2026, 12, 2, 0, 30);
		expect(formatRelative(at(2026, 11, 30, 23, 0), now, joplinFormat, en)).toBe('2 days ago');
	});

	test('less than 24 hours ago on the day before is still in hours', () => {
		const now = at(2026, 12, 2, 0, 30);
		expect(formatRelative(at(2026, 12, 1, 22, 0), now, joplinFormat, en)).toBe('2 hours ago');
	});

	test.each([
		[NOW - 10 * 1000, 'たった今'],
		[NOW - 5 * MINUTE, '5 分前'],
		[NOW - 3 * HOUR, '3 時間前'],
		[NOW - 24 * HOUR, '昨日'],
		[at(2026, 11, 29, 12, 0), '3 日前'],
		[at(2026, 11, 20, 12, 0), '2026-11-20'],
	])('%p -> %p (Japanese)', (ms, expected) => {
		expect(formatRelative(ms, NOW, joplinFormat, ja)).toBe(expected);
	});
});

describe('formatNoteDate', () => {
	const ms = NOW - 5 * MINUTE;

	test('relative, with the date and time on hover', () => {
		expect(formatNoteDate(ms, NOW, 'relative', joplinFormat, en)).toEqual({ text: '5 minutes ago', title: '2026-12-02 11:55' });
	});

	test('absolute, nothing on hover', () => {
		expect(formatNoteDate(ms, NOW, 'absolute', joplinFormat, en)).toEqual({ text: '2026-12-02 11:55', title: null });
	});
});
