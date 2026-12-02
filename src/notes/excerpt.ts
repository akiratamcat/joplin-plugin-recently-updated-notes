// The start of a note body, drawn as its thumbnail (design section 4.3).
// Does not use the Joplin API, so that it can be tested with jest.

export const MARKUP_MARKDOWN = 1;
export const MARKUP_HTML = 2;

export interface ExcerptLimits {
	// The settings gridExcerptLines and gridExcerptChars.
	maxLines: number;
	maxChars: number;
}

const FENCE = /^\s*(```|~~~)/;
const MATH_BLOCK = /^\s*\$\$\s*$/;

// Markdown: the first `maxLines` lines, cut at `maxChars` characters. A code
// block (``` or ~~~) or a math block ($$) cut in the middle is closed, so that
// the rest of the thumbnail is not drawn as code. Other formats (HTML): up to
// twice `maxChars` characters (prototype, requirements F-8).
export function excerpt(body: string | null | undefined, markupLanguage: number | null | undefined, limits: ExcerptLimits): string {
	const text = body || '';
	if ((markupLanguage || MARKUP_MARKDOWN) !== MARKUP_MARKDOWN) return text.slice(0, limits.maxChars * 2);
	let lines = text.split('\n').slice(0, limits.maxLines);
	let result = lines.join('\n');
	if (result.length > limits.maxChars) {
		result = result.slice(0, limits.maxChars);
		lines = result.split('\n');
	}
	const closing = openBlock(lines);
	if (closing) result += `\n${closing}`;
	return result;
}

// The marker that closes the block left open at the end, or null. A code
// block is closed only by the same kind of fence (``` or ~~~), and "$$"
// inside a code block is not a math block.
function openBlock(lines: string[]): string | null {
	let fence: string | null = null;
	let math = false;
	for (const line of lines) {
		const match = FENCE.exec(line);
		if (fence !== null) {
			if (match && match[1] === fence) fence = null;
		} else if (math) {
			if (MATH_BLOCK.test(line)) math = false;
		} else if (match) {
			fence = match[1];
		} else if (MATH_BLOCK.test(line)) {
			math = true;
		}
	}
	if (fence !== null) return fence;
	return math ? '$$' : null;
}

// True when the note has nothing to draw: "(No content)" is shown instead
// (design D-4).
export function isEmptyBody(body: string | null | undefined): boolean {
	return !body || !body.trim();
}
