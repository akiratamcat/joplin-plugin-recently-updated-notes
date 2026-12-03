// Generates a folder of test notes for the manual checks (design D-9: the
// plugin itself has no command that writes notes):
//   test-notes/RUN Recently Updated Notes/
// Import it into Joplin right after making it:
//   File > Import > MD - Markdown (Directory), then choose that folder.
// Joplin makes a notebook "RUN Recently Updated Notes" (with a sub-notebook
// "Project A/Minutes", for the full path on hover).
//
// Joplin takes each note's update time from its file's modification time, so
// the files are dated from "just now" to 40 days ago: relative dates, the
// day lines and the "within N days" filter can be checked. The dates count
// from when this script runs.
//
// Usage: node scripts/make-test-notes.mjs [--count 50] [--out test-notes]
// The contents are always the same; only the dates follow the clock.
// Not made: to-dos (the Markdown import makes notes only) and notes in other
// formats; make those by hand.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function option(name, fallback) {
	const index = process.argv.indexOf(`--${name}`);
	return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const count = Number(option('count', '50'));
const outDir = option('out', 'test-notes');
const root = path.join(outDir, 'RUN Recently Updated Notes');

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// A small PNG (a colour gradient), written without other packages.
function crc32(buffer) {
	let crc = ~0;
	for (const byte of buffer) {
		crc ^= byte;
		for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
	}
	return ~crc >>> 0;
}

function chunk(type, data) {
	const length = Buffer.alloc(4);
	length.writeUInt32BE(data.length);
	const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
	const crc = Buffer.alloc(4);
	crc.writeUInt32BE(crc32(body));
	return Buffer.concat([length, body, crc]);
}

function gradientPng(width, height) {
	const header = Buffer.alloc(13);
	header.writeUInt32BE(width, 0);
	header.writeUInt32BE(height, 4);
	header[8] = 8; // bit depth
	header[9] = 2; // RGB
	const rows = [];
	for (let y = 0; y < height; y++) {
		const row = Buffer.alloc(1 + width * 3);
		for (let x = 0; x < width; x++) {
			row[1 + x * 3] = Math.round((255 * x) / width);
			row[2 + x * 3] = Math.round((255 * y) / height);
			row[3 + x * 3] = 160;
		}
		rows.push(row);
	}
	return Buffer.concat([
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		chunk('IHDR', header),
		chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))),
		chunk('IEND', Buffer.alloc(0)),
	]);
}

function longBody() {
	const lines = ['# 長いノート', ''];
	for (let i = 1; i <= 10000; i++) lines.push(`${i} 行目：この行はサムネイルの冒頭だけが描かれるかを確かめるためのものです。`);
	return lines.join('\n');
}

// [file name, body, age]: the age is how long ago the note was updated.
const notes = [
	['T01 見出しと箇条書き.md', [
		'# 見出し 1', '## 見出し 2', '### 見出し 3', '',
		'- 箇条書き 1', '- 箇条書き 2', '  - 入れ子', '',
		'1. 番号 1', '2. 番号 2', '',
		'**太字**、*斜体*、~~取り消し線~~',
	].join('\n'), 10 * 1000],
	['T02 チェックボックス.md', ['- [ ] 牛乳を買う', '- [x] 卵を買う', '- [ ] パンを買う'].join('\n'), 5 * MINUTE],
	['T03 表.md', [
		'| 列 A | 列 B | 列 C |', '| --- | --- | --- |',
		'| 1 | 2 | 3 |', '| 4 | 5 | 6 |', '| 7 | 8 | 9 |',
	].join('\n'), 20 * MINUTE],
	['T04 コード.md', [
		'インラインの `code` です。', '',
		'```javascript', 'function hello(name) {', '\treturn `Hello, ${name}`;', '}', '```', '',
		'```', '言語の指定なし', '```',
	].join('\n'), 3 * HOUR],
	['T05 数式.md', ['インラインの数式 $E = mc^2$ です。', '', '$$', '\\int_0^1 x^2 \\, dx = \\frac{1}{3}', '$$'].join('\n'), 5 * HOUR],
	['T06 Mermaid.md', ['```mermaid', 'graph TD', '  A[開始] --> B{条件}', '  B -->|はい| C[処理 1]', '  B -->|いいえ| D[処理 2]', '```'].join('\n'), 26 * HOUR],
	['T07 HTML を含む Markdown.md', [
		'<div style="border: 2px solid #c62828; padding: 4px;">枠付きの div</div>', '',
		'<span style="color: #2e7d32;">緑色の span</span>', '',
		'<script>document.body.innerHTML = "スクリプトが実行されました";</script>', '',
		'<a href="#" onclick="document.body.innerHTML = \'onclick が実行されました\'">onclick 付きのリンク</a>', '',
		'<img src="x" onerror="document.body.innerHTML = \'onerror が実行されました\'">',
	].join('\n'), 2 * DAY],
	['T08 HTML 形式のノート.html', '<h1>HTML 形式のノート</h1><p>これは <b>HTML</b> 形式のノートです。</p><ul><li>項目 1</li><li>項目 2</li></ul>', 3 * DAY],
	['T09 長いノート.md', longBody(), 4 * DAY],
	['T10 空のノート.md', '', 6 * DAY],
	['T11 リンク.md', ['外部の URL：[Joplin](https://joplinapp.org)', '', '別のノートへのリンク：[T01 見出しと箇条書き](T01%20見出しと箇条書き.md)'].join('\n'), 8 * DAY],
	['T12 画像.md', ['画像の下に文があります。', '', '![グラデーション](images/gradient.png)', '', '画像の後ろの文です。'].join('\n'), 10 * DAY],
	['Project A/Minutes/T13 入れ子のノートブック.md', 'ノートブック名にマウスを重ねると「RUN Recently Updated Notes > Project A > Minutes」と出ます。', 40 * MINUTE],
];

// The notes that make the list long: one every 2 hours, after the notes above
// in age, up to about 40 days ago.
for (let i = 1; i <= count; i++) {
	const n = String(i).padStart(3, '0');
	const age = i <= 10 ? 12 * HOUR + i * 2 * HOUR : 2 * DAY + Math.round((i - 10) * ((38 * DAY) / Math.max(1, count - 10)));
	notes.push([`C${n} 件数用.md`, `件数を増やすためのノート ${n}。\n\n- 短い本文\n- 2 行目`, age]);
}

fs.rmSync(root, { recursive: true, force: true });
fs.mkdirSync(path.join(root, 'images'), { recursive: true });
fs.writeFileSync(path.join(root, 'images', 'gradient.png'), gradientPng(400, 240));

const now = Date.now();
for (const [name, body, age] of notes) {
	const file = path.join(root, name);
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, body);
	const time = new Date(now - age);
	fs.utimesSync(file, time, time);
}

console.log(`${notes.length} notes written to ${root}`);
console.log('Import now: File > Import > MD - Markdown (Directory), and choose that folder.');
