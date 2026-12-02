// DESIGN.md's scrollbar rule: no scroller shows Windows' default scrollbar.
// Each one takes `scrollbar-app` (the app's surfaces) or `scrollbar-note` (a
// note's paper) on the same element as its overflow class.
//
// A pattern scan of the source, so it checks the class strings, not the
// rendered page. Overflow set in CSS can't be tied to its element here, so the
// rule is to set it with the class, next to the scrollbar utility.

import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(fileURLToPath(import.meta.url), '../../..');

function files(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) return files(path);
		const source = /\.(svelte|css)$/.test(entry.name) && !entry.name.includes('.test.');
		return source ? [path] : [];
	});
}

const sources = files(join(root, 'src')).map((path) => ({
	name: relative(root, path).replaceAll('\\', '/'),
	text: readFileSync(path, 'utf8')
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/<!--[\s\S]*?-->/g, '')
}));

/** The CSS: a .css file, or a component's <style> block. */
function css(source: { name: string; text: string }): string {
	if (source.name.endsWith('.css')) return source.text;
	return [...source.text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
}

describe('scrollbars', () => {
	it('every overflow class has the app’s or the note’s scrollbar beside it', () => {
		const bare = sources.flatMap(({ name, text }) =>
			[...text.matchAll(/(["'`])([^"'`\n]*)\1/g)]
				.map((m) => m[2])
				.filter((classes) => /(^|\s)overflow(-[xy])?-(auto|scroll)(\s|$)/.test(classes))
				.filter((classes) => !/(^|\s)scrollbar-(app|note)(\s|$)/.test(classes))
				.map((classes) => `${name}: "${classes}"`)
		);
		expect(bare).toEqual([]);
	});

	it('no CSS makes a scroller, where the class rule can’t see it', () => {
		const found = sources
			.filter((source) => /overflow(-[xy])?\s*:\s*(auto|scroll)/.test(css(source)))
			.map((source) => source.name);
		expect(found).toEqual([]);
	});

	// Chromium drops the ::-webkit-scrollbar styling once either is set.
	it('nothing sets scrollbar-width or scrollbar-color', () => {
		const found = sources
			.filter((source) => /scrollbar-(width|color)\s*:/.test(css(source)))
			.map((source) => source.name);
		expect(found).toEqual([]);
	});
});
