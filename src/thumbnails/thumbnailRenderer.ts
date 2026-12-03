import { excerpt, ExcerptLimits, isEmptyBody, MARKUP_MARKDOWN } from '../notes/excerpt';
import { RecentNote } from '../notes/noteSource';

// Draws the thumbnails of the grid (design section 4.3): the start of each
// note body, one note at a time with Joplin's `renderMarkup` (U-18).
// The results are kept (D-7): a note with the same ID, user_updated_time and
// excerpt limits is not drawn again. At most 200 results are kept; beyond
// that, the least recently used one is dropped. When the excerpt limits
// change, all results are dropped.
// `renderMarkup` is passed in, so that this file can be tested with jest.

export interface PluginAsset {
	name: string;
	mime: string;
	path: string;
	pathIsAbsolute?: boolean;
}

// What `renderMarkup` returns (the parts used here).
export interface RenderResult {
	html: string;
	cssStrings?: string[];
	pluginAssets?: PluginAsset[];
}

export type RenderMarkup = (markupLanguage: number, markup: string) => Promise<RenderResult>;

export type Thumbnail =
	// The rendered HTML.
	| { kind: 'html'; html: string }
	// The body is empty: "(No content)" (D-4).
	| { kind: 'empty' }
	// Rendering failed: the start of the body as plain text (D-5).
	| { kind: 'failed'; text: string };

export interface Thumbnails {
	// Note ID -> thumbnail, for every note asked for.
	byId: Map<string, Thumbnail>;
	// The CSS and the plugin assets of all the thumbnails, without repeats.
	cssStrings: string[];
	pluginAssets: PluginAsset[];
	// How many notes were drawn now (not taken from the kept results).
	rendered: number;
	errors: string[];
}

interface Entry {
	thumbnail: Thumbnail;
	cssStrings: string[];
	pluginAssets: PluginAsset[];
}

// As many as the largest grid (maximum number of notes, U-25), so that a
// full grid is not drawn again every time.
export const CACHE_SIZE = 200;

// The plain text shown when rendering fails, at most this many characters.
const FAILED_TEXT_CHARS = 1000;

export class ThumbnailRenderer {
	private readonly renderMarkup: RenderMarkup;
	private readonly cacheSize: number;
	// Map keeps insertion order: the first key is the least recently used.
	private cache = new Map<string, Entry>();
	private limits: ExcerptLimits | null = null;

	public constructor(renderMarkup: RenderMarkup, cacheSize = CACHE_SIZE) {
		this.renderMarkup = renderMarkup;
		this.cacheSize = cacheSize;
	}

	public async render(notes: RecentNote[], limits: ExcerptLimits): Promise<Thumbnails> {
		if (!this.limits || this.limits.maxLines !== limits.maxLines || this.limits.maxChars !== limits.maxChars) {
			this.cache.clear();
			this.limits = { ...limits };
		}
		const result: Thumbnails = { byId: new Map(), cssStrings: [], pluginAssets: [], rendered: 0, errors: [] };
		for (const note of notes) {
			const key = `${note.id}:${note.user_updated_time}`;
			let entry = this.cache.get(key);
			if (entry) {
				// Most recently used: move to the end.
				this.cache.delete(key);
			} else {
				entry = await this.renderOne(note, limits, result);
				result.rendered++;
			}
			// A failed note is drawn again next time.
			if (entry.thumbnail.kind !== 'failed') this.cache.set(key, entry);
			result.byId.set(note.id, entry.thumbnail);
			for (const css of entry.cssStrings) {
				if (!result.cssStrings.includes(css)) result.cssStrings.push(css);
			}
			for (const asset of entry.pluginAssets) {
				if (!result.pluginAssets.some(a => a.name === asset.name)) result.pluginAssets.push(asset);
			}
		}
		while (this.cache.size > this.cacheSize) {
			this.cache.delete(this.cache.keys().next().value as string);
		}
		return result;
	}

	public size(): number {
		return this.cache.size;
	}

	private async renderOne(note: RecentNote, limits: ExcerptLimits, result: Thumbnails): Promise<Entry> {
		if (isEmptyBody(note.body)) return { thumbnail: { kind: 'empty' }, cssStrings: [], pluginAssets: [] };
		const markupLanguage = note.markup_language || MARKUP_MARKDOWN;
		const markup = excerpt(note.body, markupLanguage, limits);
		try {
			const rendered = await this.renderMarkup(markupLanguage, markup);
			if (!rendered || typeof rendered.html !== 'string') throw new Error('renderMarkup returned no HTML');
			return {
				thumbnail: { kind: 'html', html: rendered.html },
				cssStrings: rendered.cssStrings || [],
				pluginAssets: (rendered.pluginAssets || []).map(a => ({ name: a.name, mime: a.mime, path: a.path, pathIsAbsolute: a.pathIsAbsolute })),
			};
		} catch (error) {
			result.errors.push(`${note.id}: ${error && (error as any).message ? (error as any).message : String(error)}`);
			return { thumbnail: { kind: 'failed', text: markup.slice(0, FAILED_TEXT_CHARS) }, cssStrings: [], pluginAssets: [] };
		}
	}
}
