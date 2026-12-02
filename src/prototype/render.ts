import joplin from 'api';
import { log } from './log';
import { RecentNote } from './notes';

// Renders the start of each note body with Joplin's `renderMarkup` command
// (requirements U-10, docs/research/2026-12-01_markdown-rendering-for-thumbnails.md).
// P3 compares rendering one note at a time with rendering all Markdown notes
// in one call, as Joplin's YesYouKan plugin does.

export type RenderMode = 'each' | 'batch';

export interface PluginAsset {
	name: string;
	mime: string;
	path: string;
	pathIsAbsolute?: boolean;
}

export interface RenderedThumbnails {
	// Note ID -> HTML of the thumbnail.
	html: Map<string, string>;
	cssStrings: string[];
	pluginAssets: PluginAsset[];
	renderMs: number;
	calls: number;
	errors: string[];
}

const MARKDOWN = 1;
// v0.1.4: set from the settings (gridExcerptLines, gridExcerptChars).
let EXCERPT_MAX_LINES = 40;
let EXCERPT_MAX_CHARS = 3000;

export function setExcerptLimits(lines: number, chars: number) {
	EXCERPT_MAX_LINES = lines;
	EXCERPT_MAX_CHARS = chars;
}
const SEPARATOR = 'RUNPROTOTYPESEPARATOR';

// The start of the body. A code block cut in the middle is closed, so that it
// does not swallow what follows (or, in batch mode, the next notes).
export function excerpt(note: RecentNote): string {
	const body = note.body || '';
	if (note.markup_language !== MARKDOWN) return body.slice(0, EXCERPT_MAX_CHARS * 2);
	let lines = body.split('\n').slice(0, EXCERPT_MAX_LINES);
	let text = lines.join('\n');
	if (text.length > EXCERPT_MAX_CHARS) {
		text = text.slice(0, EXCERPT_MAX_CHARS);
		lines = text.split('\n');
	}
	const fences = lines.filter(line => /^\s*(```|~~~)/.test(line)).length;
	if (fences % 2 === 1) text += '\n```';
	const mathBlocks = lines.filter(line => /^\s*\$\$\s*$/.test(line)).length;
	if (mathBlocks % 2 === 1) text += '\n$$';
	return text;
}

const renderOptions = {
	audioPlayerEnabled: false,
	videoPlayerEnabled: false,
	pdfViewerEnabled: false,
};

async function renderMarkup(markupLanguage: number, markup: string): Promise<any> {
	return joplin.commands.execute('renderMarkup', markupLanguage, markup, null, renderOptions);
}

function unwrap(html: string): string {
	return html.replace(/^\s*<div id="rendered-md">/, '').replace(/<\/div>\s*$/, '');
}

function collect(result: RenderedThumbnails, rendered: any) {
	for (const css of rendered.cssStrings || []) {
		if (!result.cssStrings.includes(css)) result.cssStrings.push(css);
	}
	for (const asset of rendered.pluginAssets || []) {
		if (!result.pluginAssets.some(a => a.name === asset.name)) {
			result.pluginAssets.push({ name: asset.name, mime: asset.mime, path: asset.path, pathIsAbsolute: asset.pathIsAbsolute });
		}
	}
}

async function renderEach(notes: RecentNote[], result: RenderedThumbnails) {
	for (const note of notes) {
		try {
			const rendered = await renderMarkup(note.markup_language || MARKDOWN, excerpt(note));
			result.calls++;
			result.html.set(note.id, rendered.html);
			collect(result, rendered);
		} catch (error) {
			result.errors.push(`${note.id}: ${error && error.message ? error.message.slice(0, 200) : error}`);
		}
	}
}

async function renderBatch(notes: RecentNote[], result: RenderedThumbnails) {
	const markdown = notes.filter(n => (n.markup_language || MARKDOWN) === MARKDOWN);
	const others = notes.filter(n => (n.markup_language || MARKDOWN) !== MARKDOWN);
	if (markdown.length) {
		const parts: string[] = [];
		markdown.forEach((note, i) => {
			if (i > 0) parts.push(`\n\n${SEPARATOR}${i}\n\n`);
			parts.push(excerpt(note));
		});
		try {
			const rendered = await renderMarkup(MARKDOWN, parts.join(''));
			result.calls++;
			collect(result, rendered);
			const chunks = unwrap(rendered.html).split(new RegExp(`<p>${SEPARATOR}\\d+</p>`));
			if (chunks.length !== markdown.length) {
				result.errors.push(`batch: expected ${markdown.length} parts, got ${chunks.length} (a note swallowed a separator)`);
			}
			markdown.forEach((note, i) => {
				result.html.set(note.id, `<div id="rendered-md">${chunks[i] !== undefined ? chunks[i] : ''}</div>`);
			});
		} catch (error) {
			result.errors.push(`batch: ${error && error.message ? error.message.slice(0, 200) : error}`);
		}
	}
	// HTML notes cannot be joined with Markdown: render them one by one.
	await renderEach(others, result);
}

export async function renderThumbnails(notes: RecentNote[], mode: RenderMode): Promise<RenderedThumbnails> {
	const result: RenderedThumbnails = { html: new Map(), cssStrings: [], pluginAssets: [], renderMs: 0, calls: 0, errors: [] };
	const start = Date.now();
	if (mode === 'batch') await renderBatch(notes, result);
	else await renderEach(notes, result);
	result.renderMs = Date.now() - start;
	log('render', `${mode}: ${notes.length} notes, ${result.calls} renderMarkup calls, ${result.renderMs} ms, assets: ${result.pluginAssets.map(a => a.name).join(', ') || 'none'}${result.errors.length ? `, errors: ${result.errors.length}` : ''}`);
	for (const error of result.errors) log('render', `error: ${error}`);
	return result;
}
