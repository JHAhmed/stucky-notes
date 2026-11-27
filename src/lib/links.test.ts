import { describe, expect, it } from 'vitest';
import { findLinks, linkAt } from './links';

describe('findLinks', () => {
	it('finds http and https URLs with their positions', () => {
		expect(findLinks('Read https://v2.tauri.app/start/ first')).toEqual([
			{ start: 5, end: 32, url: 'https://v2.tauri.app/start/' }
		]);
	});

	it('adds https to www. links', () => {
		expect(findLinks('see www.example.com')).toEqual([
			{ start: 4, end: 19, url: 'https://www.example.com' }
		]);
	});

	it('leaves sentence punctuation out of the link', () => {
		expect(findLinks('Go to http://a.io/x.').map((link) => link.url)).toEqual(['http://a.io/x']);
		expect(findLinks('(see https://a.io)').map((link) => link.url)).toEqual(['https://a.io']);
	});

	it('finds several links and ignores plain words', () => {
		expect(findLinks('a https://a.io b https://b.io c').length).toBe(2);
		expect(findLinks('no links here, just a.dot')).toEqual([]);
	});
});

describe('linkAt', () => {
	const links = findLinks('x https://a.io y');

	it('finds the link a character offset falls in', () => {
		expect(linkAt(links, 2)?.url).toBe('https://a.io');
		expect(linkAt(links, 13)?.url).toBe('https://a.io');
	});

	it('is undefined outside every link', () => {
		expect(linkAt(links, 0)).toBeUndefined();
		expect(linkAt(links, 14)).toBeUndefined();
	});
});
