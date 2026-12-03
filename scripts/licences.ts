// Writes static/licenses/third-party.txt: the licence of every third-party
// package that ends up in Stucky Notes. Settings → About shows it.
//
// Run `bun run build` first: the interface's list comes from Vite, which
// writes the licence of every npm package it bundles. The Rust list comes
// from `cargo metadata` and each crate's own licence files, for the Windows
// and macOS builds.
//
// CI runs this and fails if the file changed, so it can't go stale. After
// changing a dependency, run `bun run build && bun run licences` and commit.
//
//   bun scripts/licences.ts

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'static/licenses/third-party.txt');
const viteList = join(root, '.svelte-kit/output/client/.vite/license.md');
const targets = ['x86_64-pc-windows-msvc', 'aarch64-apple-darwin'];

const rule = '='.repeat(72);
const lf = (text: string) => text.replace(/\r\n?/g, '\n').trim();

// ---- The interface: npm packages ------------------------------------------

if (!existsSync(viteList)) {
	console.error(`Missing ${viteList}. Run \`bun run build\` first.`);
	process.exit(1);
}
const vite = lf(readFileSync(viteList, 'utf8'))
	.replace(
		/^# Licenses\s+The app bundles dependencies which contain the following licenses:\s+/,
		''
	)
	.trim();

// Not in Vite's list: the icons are compiled in as virtual modules, and
// Tailwind writes CSS rather than being bundled.
const tailwind = JSON.parse(
	readFileSync(join(root, 'node_modules/tailwindcss/package.json'), 'utf8')
) as { version: string };
const mage = JSON.parse(
	readFileSync(join(root, 'node_modules/@iconify-json/mage/package.json'), 'utf8')
) as { version: string };
const extraNpm = [
	`## tailwindcss - ${tailwind.version} (MIT)`,
	lf(readFileSync(join(root, 'node_modules/tailwindcss/LICENSE'), 'utf8')),
	`## Mage Icons, through @iconify-json/mage - ${mage.version} (Apache-2.0)`,
	'Copyright MageIcons (https://github.com/Mage-Icons/mage-icons).\n' +
		'Licensed under the Apache License, Version 2.0. The full text is in the\n' +
		'Rust section below, under any crate licensed Apache-2.0.'
].join('\n\n');

// ---- The app: Rust crates -------------------------------------------------

type Package = {
	id: string;
	name: string;
	version: string;
	license: string | null;
	license_file: string | null;
	manifest_path: string;
	source: string | null;
};
type Node = { id: string; deps: { pkg: string; dep_kinds: { kind: string | null }[] }[] };
type Metadata = { packages: Package[]; resolve: { root: string; nodes: Node[] } };

const metadata = JSON.parse(
	execFileSync(
		'cargo',
		[
			'metadata',
			'--format-version',
			'1',
			'--locked',
			...targets.flatMap((t) => ['--filter-platform', t])
		],
		{ cwd: join(root, 'src-tauri'), encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }
	)
) as Metadata;

// Only crates compiled into the app: follow normal dependencies from the
// root, not build scripts' or tests' dependencies.
const nodes = new Map(metadata.resolve.nodes.map((n) => [n.id, n]));
const shipped = new Set<string>();
const queue = [metadata.resolve.root];
while (queue.length) {
	const id = queue.pop()!;
	if (shipped.has(id)) continue;
	shipped.add(id);
	for (const dep of nodes.get(id)?.deps ?? []) {
		if (dep.dep_kinds.some((k) => k.kind === null)) queue.push(dep.pkg);
	}
}
const crates = metadata.packages
	.filter((p) => shipped.has(p.id) && p.source !== null)
	.sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));

const licenceFile = /^(licen[cs]e|copying|notice|copyright|unlicense)/i;

// The same licence text is shared by many crates (the Apache 2.0 text most
// of all), so each text is written once, under every crate that ships it.
const texts = new Map<string, { text: string; crates: string[] }>();
const noText: string[] = [];

for (const crate of crates) {
	const dir = dirname(crate.manifest_path);
	const label = `${crate.name} ${crate.version} (${crate.license ?? 'see licence file'})`;
	const files = readdirSync(dir).filter((f) => licenceFile.test(f));
	if (crate.license_file && !files.includes(crate.license_file)) files.push(crate.license_file);
	// A LICENSES/ folder holds one file per licence.
	const found = files
		.map((f) => join(dir, f))
		.filter((f) => existsSync(f))
		.flatMap((f) => (statSync(f).isDirectory() ? readdirSync(f).map((g) => join(f, g)) : [f]));
	if (found.length === 0) {
		noText.push(label);
		continue;
	}
	for (const file of found.sort()) {
		const text = lf(readFileSync(file, 'utf8'));
		const key = text.replace(/\s+/g, ' ');
		const entry = texts.get(key) ?? { text, crates: [] };
		if (!entry.crates.includes(label)) entry.crates.push(label);
		texts.set(key, entry);
	}
}

const rust = [...texts.values()]
	.sort((a, b) => a.crates[0].localeCompare(b.crates[0]))
	.map(({ text, crates }) => `${crates.map((c) => `## ${c}`).join('\n')}\n\n${text}`)
	.join(`\n\n${'-'.repeat(72)}\n\n`);

// ---- Write ----------------------------------------------------------------

const file = `Stucky Notes: third-party licences

Stucky Notes is free software under the GPL-3.0. It's built on the open-source
packages below, each under its own licence. This file is generated by
scripts/licences.ts.

${rule}
THE INTERFACE (npm packages)
${rule}

${vite}

${extraNpm}

${rule}
THE APP (Rust crates)
${rule}

${rust}
${
	noText.length
		? `\n${'-'.repeat(72)}\n\nThese crates ship no licence text of their own. Each is under the licence
named, and its source, with any notices, is at crates.io/crates/<name>.\n\n${noText.join('\n')}\n`
		: ''
}`;

writeFileSync(out, file.replace(/[ \t]+$/gm, ''));
console.log(
	`Wrote ${out.slice(root.length)}: ${crates.length} crates, ${texts.size} licence texts, ${Math.round(file.length / 1024)} KB.`
);
