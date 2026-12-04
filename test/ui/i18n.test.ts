import { resolveLocale, Translator } from '../../src/i18n/gettext';
import { stringsFor } from '../../src/ui/i18n';

describe('resolveLocale (Joplin locale -> translated locale)', () => {
	test.each([
		['en_GB', 'en'],
		['ja_JP', 'ja'],
		['zh_CN', 'zh_CN'],
		['zh_TW', 'zh_TW'],
		['zh_HK', 'zh_TW'],
		['pt_BR', 'pt_BR'],
		['de_DE', 'de'],
		['nl_NL', 'en'],
		['', 'en'],
	])('%s -> %s', (joplinLocale, expected) => {
		expect(resolveLocale(joplinLocale)).toBe(expected);
	});
});

describe('Translator', () => {
	test('falls back to English without a translation', () => {
		const t = new Translator('ja', {});
		expect(t._('Refresh')).toBe('Refresh');
	});

	test('fills named placeholders', () => {
		const t = new Translator('en', null);
		expect(t._('{count} notes', { count: 3 })).toBe('3 notes');
	});
});

describe('stringsFor', () => {
	test('English', () => {
		const s = stringsFor('en_US');
		expect(s.locale).toBe('en');
		expect(s.numberLocale).toBeUndefined();
		expect(s.refresh).toBe('Refresh');
		expect(s.pluginName).toBe('Recently Updated Notes');
	});

	test('Japanese', () => {
		const s = stringsFor('ja_JP');
		expect(s.locale).toBe('ja');
		expect(s.numberLocale).toBe('ja');
		expect(s.refresh).toBe('更新');
		expect(s.showGridCommand).toBe('最近更新したノートをグリッドで表示');
		// The plugin's name is not translated.
		expect(s.pluginName).toBe('Recently Updated Notes');
	});

	test('the other languages (stage 8)', () => {
		expect(stringsFor('de_DE').close).toBe('Schließen');
		expect(stringsFor('zh_HK').refresh).toBe('重新整理');
		expect(stringsFor('ru_RU').pluginName).toBe('Recently Updated Notes');
	});

	test('Russian has three plural forms', () => {
		const s = stringsFor('ru_RU');
		expect(s.noNotesWithinDays(1)).toBe('За 1 день не обновлено ни одной заметки.');
		expect(s.noNotesWithinDays(3)).toBe('За 3 дня не обновлено ни одной заметки.');
		expect(s.noNotesWithinDays(7)).toBe('За 7 дней не обновлено ни одной заметки.');
	});

	test('a language without a translation stays in English', () => {
		expect(stringsFor('nl_NL').close).toBe('Close');
	});
});
