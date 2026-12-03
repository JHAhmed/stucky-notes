// T-04: every Tauri API a window calls is allowed by that window's capability.
//
// The C-09 mistake: a call added to a window whose capability file doesn't
// allow it. Nothing catches that until the window runs the code and the call
// fails at runtime. This test walks the imports from each window's route,
// finds the Tauri calls by pattern, and checks each against the permissions
// that window's capability files grant.
//
// It's a pattern scan, not a type checker, so it can be fooled (a window
// object passed around under another name, say). A Tauri import the table
// below doesn't know fails the test, so a new kind of call can't slip past
// unnoticed: add it to the table with the permissions it needs.
//
// Reads src-tauri/gen/schemas/acl-manifests.json, which the Rust build
// writes. Run `cargo build` (or `bun tauri dev`) once before this test.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));
const manifestsPath = join(root, 'src-tauri/gen/schemas/acl-manifests.json');

// Each window: a sample label, and the route files it runs on top of the layouts.
const windows = [
	{ label: 'main', route: 'src/routes/+page.svelte' },
	{ label: 'note-sample', route: 'src/routes/note/[id]/+page.svelte' },
	{ label: 'welcome', route: 'src/routes/welcome/+page.svelte' },
	{ label: 'chore-sample', route: 'src/routes/chore/[name]/+page.svelte' }
];
const layouts = ['src/routes/+layout.svelte', 'src/routes/+layout.ts'];

// Named imports from Tauri packages, and the permissions each one needs.
// An empty list: no IPC call, or a custom command (app commands aren't
// gated by capabilities while build.rs has no app manifest).
const imports: Record<string, Record<string, string[]>> = {
	'@tauri-apps/api/core': { invoke: [] },
	'@tauri-apps/api/app': { getVersion: ['core:app:allow-version'] },
	'@tauri-apps/api/event': {
		emit: ['core:event:allow-emit'],
		listen: ['core:event:allow-listen', 'core:event:allow-unlisten']
	},
	'@tauri-apps/api/window': {
		getCurrentWindow: [],
		PhysicalPosition: [],
		PhysicalSize: [],
		currentMonitor: ['core:window:allow-current-monitor'],
		primaryMonitor: ['core:window:allow-primary-monitor'],
		availableMonitors: ['core:window:allow-available-monitors'],
		monitorFromPoint: ['core:window:allow-monitor-from-point'],
		cursorPosition: ['core:window:allow-cursor-position']
	},
	'@tauri-apps/api/dpi': { PhysicalPosition: [], PhysicalSize: [] },
	'@tauri-apps/plugin-sql': { default: ['sql:allow-load'] },
	// settings.ts loads the store and reads, writes and saves it.
	'@tauri-apps/plugin-store': {
		load: ['store:allow-load', 'store:allow-entries', 'store:allow-set', 'store:allow-save']
	},
	'@tauri-apps/plugin-opener': {
		openUrl: ['opener:allow-open-url'],
		revealItemInDir: ['opener:allow-reveal-item-in-dir']
	},
	'@tauri-apps/plugin-autostart': {
		enable: ['autostart:allow-enable'],
		disable: ['autostart:allow-disable'],
		isEnabled: ['autostart:allow-is-enabled']
	}
};

// Methods called on the current window (`appWindow.x(` or `getCurrentWindow().x(`).
const listen = ['core:event:allow-listen', 'core:event:allow-unlisten'];
const windowMethods: Record<string, string[]> = {
	destroy: ['core:window:allow-destroy'],
	setFocus: ['core:window:allow-set-focus'],
	setSize: ['core:window:allow-set-size'],
	setPosition: ['core:window:allow-set-position'],
	innerSize: ['core:window:allow-inner-size'],
	outerSize: ['core:window:allow-outer-size'],
	outerPosition: ['core:window:allow-outer-position'],
	isFocused: ['core:window:allow-is-focused'],
	isMinimized: ['core:window:allow-is-minimized'],
	scaleFactor: ['core:window:allow-scale-factor'],
	startResizeDragging: ['core:window:allow-start-resize-dragging'],
	startDragging: ['core:window:allow-start-dragging'],
	setTitle: ['core:window:allow-set-title'],
	onFocusChanged: listen,
	onMoved: listen,
	onResized: listen,
	// Closes the window itself unless the handler prevents it.
	onCloseRequested: [...listen, 'core:window:allow-destroy']
};

// Calls on the database object from db.ts.
const dbMethods: Record<string, string[]> = {
	select: ['sql:allow-select'],
	execute: ['sql:allow-execute']
};

/** Strips comments so commented-out code doesn't count. */
function stripComments(source: string): string {
	return source
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

function resolveImport(from: string, specifier: string): string | null {
	let base: string;
	if (specifier === '#lib') base = join(root, 'src/lib/index');
	else if (specifier.startsWith('#lib/')) base = join(root, 'src/lib', specifier.slice(5));
	else if (specifier.startsWith('$lib/')) base = join(root, 'src/lib', specifier.slice(5));
	else if (specifier.startsWith('.')) base = resolve(dirname(from), specifier);
	else return null;
	const candidates = [base, `${base}.ts`, `${base}.js`, join(base, 'index.ts')];
	return candidates.find((c) => existsSync(c) && !c.endsWith('index') && isFile(c)) ?? null;
}

function isFile(path: string): boolean {
	try {
		readFileSync(path);
		return true;
	} catch {
		return false;
	}
}

const importPattern =
	/\bimport\s+(type\s+)?([\s\S]*?)\s+from\s+['"]([^'"]+)['"]|\bimport\s*\(?\s*['"]([^'"]+)['"]/g;

type Use = { file: string; call: string; permissions: string[] };

/** Every file a route runs, and every Tauri call those files make. */
function scan(entries: string[]): { files: Set<string>; uses: Use[]; unknown: string[] } {
	const files = new Set<string>();
	const uses: Use[] = [];
	const unknown: string[] = [];
	const queue = entries.map((e) => join(root, e));

	while (queue.length) {
		const file = queue.pop()!;
		if (files.has(file)) continue;
		files.add(file);
		const source = stripComments(readFileSync(file, 'utf8'));
		const rel = file.slice(root.length).replaceAll('\\', '/');

		for (const m of source.matchAll(importPattern)) {
			const [, typeOnly, clause, fromSpecifier, bareSpecifier] = m;
			const specifier = fromSpecifier ?? bareSpecifier;
			if (specifier.startsWith('@tauri-apps/')) {
				if (typeOnly) continue;
				const table = imports[specifier];
				for (const name of importedNames(clause ?? '')) {
					const permissions = table?.[name];
					if (permissions) uses.push({ file: rel, call: `${name} (${specifier})`, permissions });
					else unknown.push(`${rel}: ${name} from ${specifier}`);
				}
				continue;
			}
			const target = resolveImport(file, specifier);
			if (target && /\.(ts|js|svelte)$/.test(target)) queue.push(target);
		}

		for (const m of source.matchAll(/\b(?:appWindow|getCurrentWindow\(\))\s*\.\s*(\w+)\s*\(/g)) {
			const permissions = windowMethods[m[1]];
			if (permissions) uses.push({ file: rel, call: `window.${m[1]}()`, permissions });
			else unknown.push(`${rel}: window.${m[1]}()`);
		}
		for (const m of source.matchAll(/\bdb\s*\.\s*(\w+)\s*[(<]/g)) {
			const permissions = dbMethods[m[1]];
			if (permissions) uses.push({ file: rel, call: `db.${m[1]}()`, permissions });
			else unknown.push(`${rel}: db.${m[1]}()`);
		}
		// A drag region, unless it's switched off with ="false".
		if (/data-tauri-drag-region(?!\s*=\s*["']false["'])/.test(source)) {
			uses.push({
				file: rel,
				call: 'data-tauri-drag-region',
				permissions: ['core:window:allow-start-dragging']
			});
		}
	}
	return { files, uses, unknown };
}

/** The names a value import brings in: `X`, `{ a, b as c }`, `X, { a }`. */
function importedNames(clause: string): string[] {
	const names: string[] = [];
	const braces = clause.match(/\{([\s\S]*)\}/);
	if (braces) {
		for (const part of braces[1].split(',')) {
			const item = part.trim();
			if (!item || item.startsWith('type ')) continue;
			names.push(item.split(/\s+as\s+/)[0].trim());
		}
	}
	const outside = clause
		.replace(/\{[\s\S]*\}/, '')
		.replace(/,/g, ' ')
		.trim();
	if (outside.startsWith('* as')) names.push('*');
	else if (outside) names.push('default');
	return names;
}

type Manifest = {
	default_permission?: { permissions: string[] };
	permission_sets?: Record<string, { permissions: string[] }>;
};

/** Expands sets like `core:default` and `sql:default` into single permissions. */
function expand(permission: string, manifests: Record<string, Manifest>, out = new Set<string>()) {
	if (out.has(permission)) return out;
	out.add(permission);
	const cut = permission.lastIndexOf(':');
	const key = permission.slice(0, cut);
	const name = permission.slice(cut + 1);
	const manifest = manifests[key];
	const members =
		name === 'default'
			? manifest?.default_permission?.permissions
			: manifest?.permission_sets?.[name]?.permissions;
	for (const member of members ?? []) {
		expand(member.includes(':') ? member : `${key}:${member}`, manifests, out);
	}
	return out;
}

function globMatches(glob: string, label: string): boolean {
	const pattern = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
	return new RegExp(`^${pattern}$`).test(label);
}

describe('capabilities', () => {
	const manifests = JSON.parse(readFileSync(manifestsPath, 'utf8')) as Record<string, Manifest>;
	const capabilityDir = join(root, 'src-tauri/capabilities');
	const capabilities = readdirSync(capabilityDir)
		.filter((f) => f.endsWith('.json'))
		.map(
			(f) =>
				JSON.parse(readFileSync(join(capabilityDir, f), 'utf8')) as {
					windows: string[];
					permissions: (string | { identifier: string })[];
				}
		);

	for (const { label, route } of windows) {
		it(`allows every Tauri call the ${label} window makes`, () => {
			const allowed = new Set<string>();
			for (const capability of capabilities) {
				if (!capability.windows.some((w) => globMatches(w, label))) continue;
				for (const p of capability.permissions) {
					expand(typeof p === 'string' ? p : p.identifier, manifests, allowed);
				}
			}

			const { files, uses, unknown } = scan([...layouts, route]);
			expect(files.size, 'the import walk found nothing').toBeGreaterThan(3);
			expect(unknown, 'Tauri APIs missing from the table in this test').toEqual([]);

			const missing = uses.flatMap(({ file, call, permissions }) =>
				permissions.filter((p) => !allowed.has(p)).map((p) => `${file}: ${call} needs ${p}`)
			);
			expect(missing, `the ${label} window's capabilities`).toEqual([]);
		});
	}

	it('knows every window the Rust side opens', () => {
		// A new window label in Rust needs a row in `windows` above.
		const rust = readdirSync(join(root, 'src-tauri/src'))
			.filter((f) => f.endsWith('.rs'))
			.map((f) => readFileSync(join(root, 'src-tauri/src', f), 'utf8'))
			.join('\n');
		const routes = [...rust.matchAll(/WebviewUrl::App\(\s*(?:format!\()?\s*"([^"{]*)/g)].map(
			(m) => m[1].replace(/^\//, '').split('/')[0]
		);
		const known = ['', 'index.html', 'note', 'welcome', 'chore'];
		expect(routes.filter((r) => !known.includes(r))).toEqual([]);
	});
});
