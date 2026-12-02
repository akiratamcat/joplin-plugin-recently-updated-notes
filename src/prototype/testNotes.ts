import joplin from 'api';
import { log } from './log';

// Prototype v0.1.0: "[試作] テスト用ノートを作る" creates the notes listed in
// docs/03_test/prototype.md ("テスト用のノート") in a notebook "RUN 試作".
// The image notes (試作 12, 13) are made by hand.

const FOLDER_TITLE = 'RUN 試作';
const MARKDOWN = 1;
const HTML = 2;

interface TestNote {
	title: string;
	body: string;
	markup_language?: number;
}

function longBody(): string {
	const lines: string[] = ['# 長いノート', ''];
	for (let i = 1; i <= 10000; i++) lines.push(`${i} 行目：この行はサムネイルの冒頭だけが描かれるかを確かめるためのものです。`);
	return lines.join('\n');
}

const testNotes = (): TestNote[] => [
	{
		title: '試作 01 見出しと箇条書き',
		body: [
			'# 見出し 1', '## 見出し 2', '### 見出し 3', '',
			'- 箇条書き 1', '- 箇条書き 2', '  - 入れ子', '',
			'1. 番号 1', '2. 番号 2', '',
			'**太字**、*斜体*、~~取り消し線~~',
		].join('\n'),
	},
	{
		title: '試作 02 チェックボックス',
		body: ['- [ ] 牛乳を買う', '- [x] 卵を買う', '- [ ] パンを買う'].join('\n'),
	},
	{
		title: '試作 03 表',
		body: [
			'| 列 A | 列 B | 列 C |', '| --- | --- | --- |',
			'| 1 | 2 | 3 |', '| 4 | 5 | 6 |', '| 7 | 8 | 9 |',
		].join('\n'),
	},
	{
		title: '試作 04 コード',
		body: [
			'インラインの `code` です。', '',
			'```javascript', 'function hello(name) {', '\treturn `Hello, ${name}`;', '}', '```', '',
			'```', '言語の指定なし', '```',
		].join('\n'),
	},
	{
		title: '試作 05 数式',
		body: ['インラインの数式 $E = mc^2$ です。', '', '$$', '\\int_0^1 x^2 \\, dx = \\frac{1}{3}', '$$'].join('\n'),
	},
	{
		title: '試作 06 Mermaid',
		body: ['```mermaid', 'graph TD', '  A[開始] --> B{条件}', '  B -->|はい| C[処理 1]', '  B -->|いいえ| D[処理 2]', '```'].join('\n'),
	},
	{
		title: '試作 07 HTML を含む Markdown',
		body: [
			'<div style="border: 2px solid #c62828; padding: 4px;">枠付きの div</div>', '',
			'<span style="color: #2e7d32;">緑色の span</span>', '',
			'<script>document.body.innerHTML = "スクリプトが実行されました";</script>', '',
			'<a href="#" onclick="document.body.innerHTML = \'onclick が実行されました\'">onclick 付きのリンク</a>', '',
			'<img src="x" onerror="document.body.innerHTML = \'onerror が実行されました\'">',
		].join('\n'),
	},
	{
		title: '試作 08 HTML 形式のノート',
		markup_language: HTML,
		body: '<h1>HTML 形式のノート</h1><p>これは <b>HTML</b> 形式のノートです。</p><ul><li>項目 1</li><li>項目 2</li></ul>',
	},
	{ title: '試作 09 長いノート', body: longBody() },
	{ title: '試作 10 空のノート', body: '' },
];

async function findOrCreateFolder(): Promise<string> {
	for (let page = 1; page <= 20; page++) {
		const response = await joplin.data.get(['folders'], { fields: ['id', 'title'], limit: 100, page });
		const found = response.items.find((f: any) => f.title === FOLDER_TITLE);
		if (found) return found.id;
		if (!response.has_more) break;
	}
	const folder = await joplin.data.post(['folders'], null, { title: FOLDER_TITLE });
	return folder.id;
}

export async function createTestNotes(): Promise<string> {
	const folderId = await findOrCreateFolder();
	const created: Record<string, string> = {};
	// The count notes first, so that the notes to look at are on top.
	for (let i = 1; i <= 50; i++) {
		const n = String(i).padStart(2, '0');
		await joplin.data.post(['notes'], null, {
			parent_id: folderId,
			title: `試作 件数用 ${n}`,
			body: `件数を増やすためのノート ${n}。\n\n- 短い本文\n- 2 行目`,
		});
	}
	for (const note of testNotes()) {
		const saved = await joplin.data.post(['notes'], null, {
			parent_id: folderId,
			title: note.title,
			body: note.body,
			markup_language: note.markup_language || MARKDOWN,
		});
		created[note.title] = saved.id;
	}
	// 試作 11 links to 試作 01.
	await joplin.data.post(['notes'], null, {
		parent_id: folderId,
		title: '試作 11 リンク',
		body: [
			'外部の URL：[Joplin](https://joplinapp.org)', '',
			`別のノートへのリンク：[試作 01 見出しと箇条書き](:/${created['試作 01 見出しと箇条書き']})`,
		].join('\n'),
	});
	const message = `「${FOLDER_TITLE}」に 61 件のノートを作りました。画像のノート（試作 12、13）は手で作ってください。`;
	log('test', message);
	return message;
}
