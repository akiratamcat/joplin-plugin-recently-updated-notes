import { excerpt, isEmptyBody, MARKUP_HTML, MARKUP_MARKDOWN } from '../../src/notes/excerpt';

const limits = { maxLines: 3, maxChars: 20 };

describe('excerpt (Markdown)', () => {
	test('a short body is kept as it is', () => {
		expect(excerpt('# Title\ntext', MARKUP_MARKDOWN, limits)).toBe('# Title\ntext');
	});

	test('cut at the maximum number of lines', () => {
		expect(excerpt('1\n2\n3\n4\n5', MARKUP_MARKDOWN, limits)).toBe('1\n2\n3');
	});

	test('cut at the maximum number of characters', () => {
		expect(excerpt('a'.repeat(50), MARKUP_MARKDOWN, limits)).toBe('a'.repeat(20));
	});

	test('the smaller of the two limits wins', () => {
		expect(excerpt('aaaaaaaaaa\nbbbbbbbbbb\ncccccccccc', MARKUP_MARKDOWN, limits)).toBe('aaaaaaaaaa\nbbbbbbbbb');
	});

	test('a code block cut in the middle is closed', () => {
		expect(excerpt('text\n```js\ncode\ncode', MARKUP_MARKDOWN, limits)).toBe('text\n```js\ncode\n```');
	});

	test('a ~~~ code block is closed with ~~~', () => {
		expect(excerpt('~~~\ncode\ncode\ncode', MARKUP_MARKDOWN, limits)).toBe('~~~\ncode\ncode\n~~~');
	});

	test('a closed code block is left alone', () => {
		expect(excerpt('```\ncode\n```\nmore', MARKUP_MARKDOWN, { maxLines: 10, maxChars: 100 })).toBe('```\ncode\n```\nmore');
	});

	test('~~~ inside a ``` block does not close it', () => {
		expect(excerpt('```\n~~~\ncode', MARKUP_MARKDOWN, limits)).toBe('```\n~~~\ncode\n```');
	});

	test('a math block cut in the middle is closed', () => {
		expect(excerpt('text\n$$\nx^2', MARKUP_MARKDOWN, limits)).toBe('text\n$$\nx^2\n$$');
	});

	test('$$ inside a code block is not a math block', () => {
		expect(excerpt('```\n$$\n```', MARKUP_MARKDOWN, limits)).toBe('```\n$$\n```');
	});

	test('no body', () => {
		expect(excerpt(null, MARKUP_MARKDOWN, limits)).toBe('');
		expect(excerpt(undefined, undefined, limits)).toBe('');
	});
});

describe('excerpt (HTML)', () => {
	test('up to twice the maximum number of characters, lines not counted', () => {
		const body = '<p>a</p>\n'.repeat(10);
		expect(excerpt(body, MARKUP_HTML, limits)).toBe(body.slice(0, 40));
	});
});

describe('isEmptyBody', () => {
	test.each([
		['', true],
		['  \n\t ', true],
		[null, true],
		['x', false],
	])('%p -> %p', (body, expected) => {
		expect(isEmptyBody(body)).toBe(expected);
	});
});
