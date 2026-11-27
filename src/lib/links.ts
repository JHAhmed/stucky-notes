export type Link = { start: number; end: number; url: string };

const URL_PATTERN = /\bhttps?:\/\/[^\s<>"]+|\bwww\.[^\s<>"]+/gi;
// Punctuation that usually ends the sentence, not the URL.
const TRAILING = /[.,;:!?)\]'"]+$/;

/** Every URL in a line of text, with its character range. */
export function findLinks(text: string): Link[] {
	return [...text.matchAll(URL_PATTERN)].map((match) => {
		const raw = match[0].replace(TRAILING, '');
		const url = raw.toLowerCase().startsWith('www.') ? `https://${raw}` : raw;
		const start = match.index ?? 0;
		return { start, end: start + raw.length, url };
	});
}

export function linkAt(links: Link[], offset: number): Link | undefined {
	return links.find((link) => offset >= link.start && offset < link.end);
}
