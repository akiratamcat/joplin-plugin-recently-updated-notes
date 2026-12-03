import { RecentNote } from '../../src/notes/noteSource';
import { RenderResult, ThumbnailRenderer } from '../../src/thumbnails/thumbnailRenderer';

const LIMITS = { maxLines: 40, maxChars: 3000 };

function note(id: string, body: string, time = 1000, extra: Partial<RecentNote> = {}): RecentNote {
	return { id, title: id, parent_id: 'f', user_updated_time: time, is_todo: 0, todo_completed: 0, markup_language: 1, body, ...extra };
}

// A fake renderMarkup that records what it was asked to draw.
function fakeRender(fail: (markup: string) => boolean = () => false) {
	const calls: { markupLanguage: number; markup: string }[] = [];
	const render = async (markupLanguage: number, markup: string): Promise<RenderResult> => {
		calls.push({ markupLanguage, markup });
		if (fail(markup)) throw new Error('render failed');
		return {
			html: `<p>${markup}</p>`,
			cssStrings: markup.includes('$') ? ['.katex {}'] : [],
			pluginAssets: markup.includes('mermaid') ? [{ name: 'mermaid.js', mime: 'application/javascript', path: 'x/mermaid.js' }] : [],
		};
	};
	return { calls, render };
}

describe('ThumbnailRenderer', () => {
	test('draws each note once and keeps the results', async () => {
		const { calls, render } = fakeRender();
		const renderer = new ThumbnailRenderer(render);
		const notes = [note('a', 'A'), note('b', 'B')];
		const first = await renderer.render(notes, LIMITS);
		expect(first.rendered).toBe(2);
		expect(first.byId.get('a')).toEqual({ kind: 'html', html: '<p>A</p>' });
		const second = await renderer.render(notes, LIMITS);
		expect(second.rendered).toBe(0);
		expect(second.byId.get('b')).toEqual({ kind: 'html', html: '<p>B</p>' });
		expect(calls).toHaveLength(2);
	});

	test('a note edited (another user_updated_time) is drawn again', async () => {
		const { calls, render } = fakeRender();
		const renderer = new ThumbnailRenderer(render);
		await renderer.render([note('a', 'old', 1000)], LIMITS);
		const result = await renderer.render([note('a', 'new', 2000)], LIMITS);
		expect(result.byId.get('a')).toEqual({ kind: 'html', html: '<p>new</p>' });
		expect(calls.map(c => c.markup)).toEqual(['old', 'new']);
	});

	test('other excerpt limits: everything is drawn again', async () => {
		const { calls, render } = fakeRender();
		const renderer = new ThumbnailRenderer(render);
		const notes = [note('a', 'line 1\nline 2\nline 3')];
		await renderer.render(notes, LIMITS);
		await renderer.render(notes, { maxLines: 1, maxChars: 3000 });
		expect(calls.map(c => c.markup)).toEqual(['line 1\nline 2\nline 3', 'line 1']);
		expect(renderer.size()).toBe(1);
	});

	test('the start of the body is drawn, with the note\'s format', async () => {
		const { calls, render } = fakeRender();
		const renderer = new ThumbnailRenderer(render);
		await renderer.render([note('a', '```\ncode', 1000), note('h', '<b>html</b>', 1000, { markup_language: 2 })], LIMITS);
		expect(calls).toEqual([{ markupLanguage: 1, markup: '```\ncode\n```' }, { markupLanguage: 2, markup: '<b>html</b>' }]);
	});

	test('an empty body is not drawn: "(No content)"', async () => {
		const { calls, render } = fakeRender();
		const renderer = new ThumbnailRenderer(render);
		const result = await renderer.render([note('a', ''), note('b', ' \n ')], LIMITS);
		expect(result.byId.get('a')).toEqual({ kind: 'empty' });
		expect(result.byId.get('b')).toEqual({ kind: 'empty' });
		expect(calls).toHaveLength(0);
	});

	test('a failure: the start of the body as text, drawn again next time', async () => {
		const { calls, render } = fakeRender(markup => markup.startsWith('bad'));
		const renderer = new ThumbnailRenderer(render);
		const result = await renderer.render([note('a', 'bad note')], LIMITS);
		expect(result.byId.get('a')).toEqual({ kind: 'failed', text: 'bad note' });
		expect(result.errors).toEqual(['a: render failed']);
		await renderer.render([note('a', 'bad note')], LIMITS);
		expect(calls).toHaveLength(2);
	});

	test('CSS and plugin assets gathered without repeats, also from kept results', async () => {
		const { render } = fakeRender();
		const renderer = new ThumbnailRenderer(render);
		const notes = [note('a', '$x$ mermaid'), note('b', '$y$ mermaid')];
		await renderer.render(notes, LIMITS);
		const result = await renderer.render(notes, LIMITS);
		expect(result.cssStrings).toEqual(['.katex {}']);
		expect(result.pluginAssets.map(a => a.name)).toEqual(['mermaid.js']);
	});

	test('keeps at most the cache size, dropping the least recently used', async () => {
		const { calls, render } = fakeRender();
		const renderer = new ThumbnailRenderer(render, 2);
		await renderer.render([note('a', 'A'), note('b', 'B')], LIMITS);
		await renderer.render([note('a', 'A')], LIMITS); // a used again
		await renderer.render([note('c', 'C')], LIMITS); // b dropped
		expect(renderer.size()).toBe(2);
		calls.length = 0;
		await renderer.render([note('a', 'A'), note('b', 'B')], LIMITS);
		expect(calls.map(c => c.markup)).toEqual(['B']);
	});
});
