# Chunk 1: Design Foundations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn DESIGN.md's foundations into code: colour, shadow, radius and type tokens as Tailwind classes, the three bundled fonts, MageIcons, and System/Light/Dark theme switching. All of it is visible on a dev-only `/dev/design` page.

**Architecture:**

- All tokens are CSS custom properties in one file, `src/lib/styles/tokens.css`: light values on `:root`, dark values for System-dark and for explicit Dark.
- `src/routes/layout.css` maps them into Tailwind v4's `@theme inline`, so components write `bg-canvas`, `shadow-card` and `type-body` instead of raw values.
- Fonts come from Fontsource npm packages, which Vite bundles into the app, so nothing is fetched at runtime.
- Icons compile into the bundle through `unplugin-icons`.
- A tiny `applyTheme` function sets or removes `data-theme` on `<html>`.

**Tech Stack:** Tailwind CSS 4, Fontsource (`@fontsource-variable/google-sans-flex` 5.3, `@fontsource-variable/parkinsans` 5.3, `@fontsource/boldonse` 5.3), `unplugin-icons` 24 with `@iconify-json/mage` 1.2, Vitest 5.

**Spec:** [DESIGN.md](../../../DESIGN.md) (Colors, Typography, Icons, Elevation and depth, Shapes, Note windows > Paper colours, Iteration guide) and the theme decision in [Behaviour details before the build plan](../../wayfinder/tickets/behaviour-details.md). Roadmap: [Phase 1 Roadmap](2026-11-27-phase-1-roadmap.md).

## Global Constraints

- Every colour value is copied exactly from DESIGN.md `colors`, `colors-dark` and `note-colors`.
- Dark values apply under both `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) }` and `:root[data-theme="dark"]` (DESIGN.md Iteration guide 1).
- Fonts are bundled. No request to Google Fonts or any CDN at runtime.
- Every icon is a MageIcon, imported as `~icons/mage/<name>`. No Unicode symbols or emoji anywhere, including text on the preview page (no ×, ✓, →, · or •).
- Weights stop at 600 (Boldonse excepted).
- Keep code plain. Comments only where something is non-obvious.
- Run commands with Bun (`bun run …`, `bun add …`), never plain `bun build`.

## File Structure

| File                                          | Responsibility                                                                           |
| --------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `src/lib/styles/tokens.css` (create)          | Every DESIGN.md token as a CSS variable, light and dark                                  |
| `src/routes/layout.css` (modify)              | Tailwind import, token-to-utility mapping (`@theme inline`), type utilities, base styles |
| `src/routes/+layout.svelte` (modify)          | Imports the fonts and `layout.css` once for every window                                 |
| `src/lib/theme.ts` (create)                   | `ThemeSetting` type and `applyTheme()`                                                   |
| `src/lib/theme.test.ts` (create)              | Unit tests for `applyTheme()`                                                            |
| `vite.config.ts` (modify)                     | Adds the icons plugin and Vitest config                                                  |
| `tsconfig.json` (modify)                      | Adds icon component types                                                                |
| `package.json` (modify)                       | New dependencies, `test` script                                                          |
| `src/routes/dev/design/+page.ts` (create)     | 404s outside dev                                                                         |
| `src/routes/dev/design/+page.svelte` (create) | The token preview page                                                                   |
| `src/routes/+page.svelte` (modify)            | Replaces the SvelteKit welcome text with a placeholder and a dev link                    |
| `static/licenses/*.txt` (create)              | The three fonts' OFL licence files, shipped with the app                                 |

---

### Task 1: Tokens and Tailwind mapping

**Files:**

- Create: `src/lib/styles/tokens.css`
- Modify: `src/routes/layout.css`

**Interfaces:**

- Produces: Tailwind classes used by every later chunk:
  - Colours: `bg-*`, `text-*` and `border-*` for `canvas`, `surface`, `surface-sunken`, `raised-top`, `raised-bottom`, `fill`, `backdrop`, `ink`, `ink-muted`, `ink-subtle`, `ink-disabled`, `hairline`, `hairline-strong`, `accent`, `accent-bottom`, `accent-edge`, `accent-ink`, `on-accent`, `focus-ring`, `danger`, `success`, `scrim`, `paper-yellow`, `paper-mint`, `paper-sky`, `paper-pink`, `paper-lilac`, `paper-peach`, `note-ink`
  - Shadows: `shadow-sunken`, `shadow-raised`, `shadow-card`, `shadow-floating`, `shadow-primary`, `shadow-note`
  - Radii: `rounded-xs` 4px, `rounded-sm` 6px, `rounded-md` 8px, `rounded-lg` 12px, `rounded-xl` 14px; `rounded-full` for the pill
  - Fonts: `font-ui`, `font-display`, `font-wordmark`
  - Type: `type-<token>` for every DESIGN.md typography token (`type-body`, `type-title`, `type-note-body`, …)
- Spacing stays on Tailwind's built-in 4px scale (`gap-2` = 8px = `{spacing.xs}`), which matches DESIGN.md's 4px base.

- [ ] **Step 1: Create `src/lib/styles/tokens.css`**

```css
/* Every token in DESIGN.md as a CSS variable.
   Light values sit on :root. Dark values appear twice, as DESIGN.md's
   iteration guide asks: once for the "System" setting when Windows is dark,
   once for an explicit "Dark" setting. */

:root {
	color-scheme: light;

	--canvas: #f3f3f5;
	--surface: #ffffff;
	--surface-sunken: #f6f6f7;
	--raised-top: #ffffff;
	--raised-bottom: #f4f4f6;
	--fill: #ececef;
	--backdrop: #e6e6e9;
	--ink: #111113;
	--ink-muted: #55575e;
	--ink-subtle: #6a6c73;
	--ink-disabled: #8b8d94;
	--hairline: #e6e6e9;
	--hairline-strong: #d6d6db;
	--highlight: rgba(255, 255, 255, 0.95);
	--shade: rgba(17, 17, 19, 0.06);
	--accent: #f6bd48;
	--accent-bottom: #e8a526;
	--accent-edge: #d4961c;
	--accent-ink: #946405;
	--on-accent: #1d1503;
	--focus-ring: #946405;
	--danger: #c93a3a;
	--success: #25844a;
	--scrim: rgba(17, 17, 19, 0.32);

	/* Note paper: the light "paper" colours here, the "paper-dark" ones below. */
	--paper-yellow: #fde68a;
	--paper-mint: #bbf7d0;
	--paper-sky: #bae6fd;
	--paper-pink: #fbcfe8;
	--paper-lilac: #ddd6fe;
	--paper-peach: #fed7aa;
	--note-ink: #2a2516;
	--note-highlight: rgba(255, 255, 255, 0.5);

	/* Elevation recipes (DESIGN.md "Elevation and depth"). */
	--elev-sunken: inset 0 1px 2px var(--shade);
	--elev-raised: inset 0 1px 0 var(--highlight), 0 1px 2px var(--shade);
	--elev-card: 0 0 0 1px var(--hairline), 0 1px 3px var(--shade), inset 0 1px 0 var(--highlight);
	--elev-floating:
		0 0 0 1px var(--hairline), 0 1px 2px var(--shade), 0 12px 32px -8px rgba(17, 17, 19, 0.14);
	--elev-primary:
		inset 0 1px 0 rgba(255, 255, 255, 0.45), 0 1px 2px rgba(160, 105, 10, 0.35),
		0 4px 10px -4px rgba(200, 140, 20, 0.5);
	--elev-note:
		0 0 0 1px rgba(0, 0, 0, 0.08), inset 0 1px 0 var(--note-highlight),
		0 2px 4px rgba(0, 0, 0, 0.1), 0 8px 16px -8px rgba(0, 0, 0, 0.25);
}

@media (prefers-color-scheme: dark) {
	:root:not([data-theme='light']) {
		color-scheme: dark;

		--canvas: #0c0c0e;
		--surface: #131417;
		--surface-sunken: #0e0f11;
		--raised-top: #212226;
		--raised-bottom: #1a1b1e;
		--fill: #1a1b1f;
		--backdrop: #050506;
		--ink: #f1f1f2;
		--ink-muted: #a0a2a8;
		--ink-subtle: #82858c;
		--ink-disabled: #5f6269;
		--hairline: #222327;
		--hairline-strong: #303237;
		--highlight: rgba(255, 255, 255, 0.06);
		--shade: rgba(0, 0, 0, 0.35);
		--accent: #f6bd48;
		--accent-bottom: #e5a52a;
		--accent-edge: #c98f1c;
		--accent-ink: #f4b740;
		--on-accent: #1d1503;
		--focus-ring: #f4b740;
		--danger: #f07a7a;
		--success: #4cc67c;
		--scrim: rgba(0, 0, 0, 0.55);

		--paper-yellow: #3a3218;
		--paper-mint: #183528;
		--paper-sky: #16303f;
		--paper-pink: #3d1f30;
		--paper-lilac: #29243f;
		--paper-peach: #3d2818;
		--note-ink: #f1ece0;
		--note-highlight: rgba(255, 255, 255, 0.06);
	}
}

:root[data-theme='dark'] {
	color-scheme: dark;

	--canvas: #0c0c0e;
	--surface: #131417;
	--surface-sunken: #0e0f11;
	--raised-top: #212226;
	--raised-bottom: #1a1b1e;
	--fill: #1a1b1f;
	--backdrop: #050506;
	--ink: #f1f1f2;
	--ink-muted: #a0a2a8;
	--ink-subtle: #82858c;
	--ink-disabled: #5f6269;
	--hairline: #222327;
	--hairline-strong: #303237;
	--highlight: rgba(255, 255, 255, 0.06);
	--shade: rgba(0, 0, 0, 0.35);
	--accent: #f6bd48;
	--accent-bottom: #e5a52a;
	--accent-edge: #c98f1c;
	--accent-ink: #f4b740;
	--on-accent: #1d1503;
	--focus-ring: #f4b740;
	--danger: #f07a7a;
	--success: #4cc67c;
	--scrim: rgba(0, 0, 0, 0.55);

	--paper-yellow: #3a3218;
	--paper-mint: #183528;
	--paper-sky: #16303f;
	--paper-pink: #3d1f30;
	--paper-lilac: #29243f;
	--paper-peach: #3d2818;
	--note-ink: #f1ece0;
	--note-highlight: rgba(255, 255, 255, 0.06);
}
```

Why the elevation recipes are variables too: they refer to `--shade` and `--highlight`. The dark blocks change those on the same `:root` element, so the shadows switch with the theme without being written twice.

- [ ] **Step 2: Replace `src/routes/layout.css`**

```css
@import 'tailwindcss';
@import '../lib/styles/tokens.css';

/* Map the tokens to Tailwind utilities. "inline" makes each class use the
   variable directly (bg-canvas -> background-color: var(--canvas)), so the
   classes follow the theme. The reset drops Tailwind's default palette so
   only DESIGN.md colours exist. */
@theme inline {
	--color-*: initial;
	--color-canvas: var(--canvas);
	--color-surface: var(--surface);
	--color-surface-sunken: var(--surface-sunken);
	--color-raised-top: var(--raised-top);
	--color-raised-bottom: var(--raised-bottom);
	--color-fill: var(--fill);
	--color-backdrop: var(--backdrop);
	--color-ink: var(--ink);
	--color-ink-muted: var(--ink-muted);
	--color-ink-subtle: var(--ink-subtle);
	--color-ink-disabled: var(--ink-disabled);
	--color-hairline: var(--hairline);
	--color-hairline-strong: var(--hairline-strong);
	--color-accent: var(--accent);
	--color-accent-bottom: var(--accent-bottom);
	--color-accent-edge: var(--accent-edge);
	--color-accent-ink: var(--accent-ink);
	--color-on-accent: var(--on-accent);
	--color-focus-ring: var(--focus-ring);
	--color-danger: var(--danger);
	--color-success: var(--success);
	--color-scrim: var(--scrim);
	--color-paper-yellow: var(--paper-yellow);
	--color-paper-mint: var(--paper-mint);
	--color-paper-sky: var(--paper-sky);
	--color-paper-pink: var(--paper-pink);
	--color-paper-lilac: var(--paper-lilac);
	--color-paper-peach: var(--paper-peach);
	--color-note-ink: var(--note-ink);

	--shadow-sunken: var(--elev-sunken);
	--shadow-raised: var(--elev-raised);
	--shadow-card: var(--elev-card);
	--shadow-floating: var(--elev-floating);
	--shadow-primary: var(--elev-primary);
	--shadow-note: var(--elev-note);

	--radius-xs: 4px;
	--radius-sm: 6px;
	--radius-md: 8px;
	--radius-lg: 12px;
	--radius-xl: 14px;

	--font-ui:
		'Google Sans Flex Variable', 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif;
	--font-display: 'Parkinsans Variable', 'Google Sans Flex Variable', 'Segoe UI', sans-serif;
	--font-wordmark: 'Boldonse', 'Arial Black', sans-serif;
}

/* DESIGN.md typography tokens, one class each: class="type-body". */
@utility type-wordmark-sm {
	font-family: var(--font-wordmark);
	font-size: 12px;
	font-weight: 400;
	line-height: 1;
	letter-spacing: -0.12px;
}
@utility type-wordmark-md {
	font-family: var(--font-wordmark);
	font-size: 18px;
	font-weight: 400;
	line-height: 1;
	letter-spacing: -0.18px;
}
@utility type-display-xl {
	font-family: var(--font-display);
	font-size: 64px;
	font-weight: 600;
	line-height: 1.05;
	letter-spacing: -1.9px;
}
@utility type-display-lg {
	font-family: var(--font-display);
	font-size: 44px;
	font-weight: 600;
	line-height: 1.1;
	letter-spacing: -1.2px;
}
@utility type-display-md {
	font-family: var(--font-display);
	font-size: 30px;
	font-weight: 600;
	line-height: 1.15;
	letter-spacing: -0.7px;
}
@utility type-headline {
	font-family: var(--font-ui);
	font-size: 22px;
	font-weight: 600;
	line-height: 1.25;
	letter-spacing: -0.3px;
}
@utility type-subhead {
	font-family: var(--font-ui);
	font-size: 17px;
	font-weight: 400;
	line-height: 1.5;
	letter-spacing: -0.1px;
}
@utility type-body-lg {
	font-family: var(--font-ui);
	font-size: 15px;
	font-weight: 400;
	line-height: 1.55;
	letter-spacing: 0;
}
@utility type-title {
	font-family: var(--font-ui);
	font-size: 17px;
	font-weight: 600;
	line-height: 1.3;
	letter-spacing: -0.25px;
}
@utility type-body {
	font-family: var(--font-ui);
	font-size: 13px;
	font-weight: 400;
	line-height: 1.45;
	letter-spacing: 0;
}
@utility type-body-strong {
	font-family: var(--font-ui);
	font-size: 13px;
	font-weight: 500;
	line-height: 1.45;
	letter-spacing: 0;
}
@utility type-caption {
	font-family: var(--font-ui);
	font-size: 11.5px;
	font-weight: 400;
	line-height: 1.4;
	letter-spacing: 0;
}
@utility type-label {
	font-family: var(--font-ui);
	font-size: 11.5px;
	font-weight: 600;
	line-height: 1.3;
	letter-spacing: 0;
}
@utility type-button {
	font-family: var(--font-ui);
	font-size: 12.5px;
	font-weight: 500;
	line-height: 1.2;
	letter-spacing: 0;
}
@utility type-button-lg {
	font-family: var(--font-ui);
	font-size: 14px;
	font-weight: 500;
	line-height: 1.2;
	letter-spacing: 0;
}
@utility type-kbd {
	font-family: var(--font-ui);
	font-size: 11px;
	font-weight: 500;
	line-height: 1;
	letter-spacing: 0;
}
@utility type-note-body {
	font-family: var(--font-display);
	font-size: 14px;
	font-weight: 400;
	line-height: 1.5;
	letter-spacing: 0;
}

@layer base {
	html {
		background-color: var(--canvas);
		color: var(--ink);
		font-family: var(--font-ui);
		font-size: 13px;
		line-height: 1.45;
		-webkit-font-smoothing: antialiased;
	}

	h1,
	h2,
	h3 {
		text-wrap: balance;
	}

	/* DESIGN.md "Focus": every focusable element, keyboard focus only. */
	:focus-visible {
		outline: 2px solid var(--focus-ring);
		outline-offset: 2px;
	}
}
```

This drops the `@tailwindcss/typography` plugin line: DESIGN.md has no long-form prose in the app, so nothing uses it. Task 4 removes the package.

- [ ] **Step 3: Check that it compiles**

Run: `bun run build`
Expected: the build succeeds with no CSS errors.

- [ ] **Step 4: Commit**

```bash
git add src/lib/styles/tokens.css src/routes/layout.css
git commit -m "Add DESIGN.md tokens as CSS variables and Tailwind utilities"
```

---

### Task 2: Bundled fonts

**Files:**

- Modify: `src/routes/+layout.svelte`, `package.json`
- Create: `static/licenses/google-sans-flex.txt`, `static/licenses/parkinsans.txt`, `static/licenses/boldonse.txt`

**Interfaces:**

- Consumes: `--font-ui`, `--font-display`, `--font-wordmark` from Task 1. Their first family names (`Google Sans Flex Variable`, `Parkinsans Variable`, `Boldonse`) are the names Fontsource registers.
- Produces: the fonts loaded in every window.

- [ ] **Step 1: Install the font packages**

Run: `bun add @fontsource-variable/google-sans-flex@^5.3.2 @fontsource-variable/parkinsans@^5.3.0 @fontsource/boldonse@^5.3.0`

These are regular dependencies, not dev dependencies: their font files end up in the built app.

- [ ] **Step 2: Check the registered family names**

Run: `grep -h "font-family" node_modules/@fontsource-variable/google-sans-flex/index.css node_modules/@fontsource-variable/parkinsans/index.css node_modules/@fontsource/boldonse/index.css | sort -u`
Expected: `'Google Sans Flex Variable'`, `'Parkinsans Variable'` and `'Boldonse'`. If a name differs, change the first family in the matching `--font-*` line of `src/routes/layout.css` to that name.

- [ ] **Step 3: Import the fonts in `src/routes/+layout.svelte`**

```svelte
<script lang="ts">
	// Fonts are bundled into the app (DESIGN.md: never fetched at runtime).
	import '@fontsource-variable/google-sans-flex';
	import '@fontsource-variable/parkinsans';
	import '@fontsource/boldonse';
	import './layout.css';

	let { children }: LayoutProps = $props();
</script>

{@render children()}
```

- [ ] **Step 4: Ship the licences**

The fonts are under the SIL Open Font License, which asks for the licence to travel with the font files.

```bash
mkdir -p static/licenses
cp node_modules/@fontsource-variable/google-sans-flex/LICENSE static/licenses/google-sans-flex.txt
cp node_modules/@fontsource-variable/parkinsans/LICENSE static/licenses/parkinsans.txt
cp node_modules/@fontsource/boldonse/LICENSE static/licenses/boldonse.txt
```

Expected: three files, each starting with a copyright line and "SIL OPEN FONT LICENSE".

- [ ] **Step 5: Build and confirm the fonts are bundled**

Run: `bun run build && ls build/_app/immutable/assets | grep -c woff2`
Expected: the build succeeds and the count is at least 3.

- [ ] **Step 6: Commit**

```bash
git add package.json bun.lock src/routes/+layout.svelte static/licenses
git commit -m "Bundle Google Sans Flex, Parkinsans and Boldonse with their licences"
```

---

### Task 3: Theme switching

**Files:**

- Create: `src/lib/theme.ts`, `src/lib/theme.test.ts`
- Modify: `vite.config.ts`, `package.json`

**Interfaces:**

- Produces:
  - `type ThemeSetting = 'system' | 'light' | 'dark'`
  - `applyTheme(setting: ThemeSetting, root?: { dataset: DOMStringMap }): void`, where `root` defaults to `document.documentElement`. Chunk 8 calls this when the Settings theme changes.
  - `bun run test`, which later chunks use.

- [ ] **Step 1: Install Vitest and add the script**

Run: `bun add -D vitest@^5.1.2`

Then add to `"scripts"` in `package.json`:

```json
"test": "vitest run",
```

- [ ] **Step 2: Tell Vitest where tests live, in `vite.config.ts`**

Add this as the very first line of the file:

```ts
/// <reference types="vitest/config" />
```

and add this key inside `defineConfig({ … })`, after `server`:

```ts
test: {
	include: ['src/**/*.test.ts'];
}
```

- [ ] **Step 3: Write the failing test, `src/lib/theme.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { applyTheme } from './theme';

// A stand-in for <html>: applyTheme only touches its dataset.
const fakeRoot = (theme?: string) => ({ dataset: (theme ? { theme } : {}) as DOMStringMap });

describe('applyTheme', () => {
	it('sets data-theme for Light', () => {
		const root = fakeRoot();
		applyTheme('light', root);
		expect(root.dataset.theme).toBe('light');
	});

	it('sets data-theme for Dark', () => {
		const root = fakeRoot('light');
		applyTheme('dark', root);
		expect(root.dataset.theme).toBe('dark');
	});

	it('removes data-theme for System, so Windows decides', () => {
		const root = fakeRoot('dark');
		applyTheme('system', root);
		expect('theme' in root.dataset).toBe(false);
	});
});
```

- [ ] **Step 4: Run it and watch it fail**

Run: `bun run test`
Expected: FAIL, because `./theme` doesn't exist ("Failed to resolve import").

- [ ] **Step 5: Implement `src/lib/theme.ts`**

```ts
export type ThemeSetting = 'system' | 'light' | 'dark';

/**
 * Light and Dark pin the theme with data-theme on <html>. System removes it,
 * so the CSS falls back to prefers-color-scheme, which follows Windows.
 */
export function applyTheme(
	setting: ThemeSetting,
	root: { dataset: DOMStringMap } = document.documentElement
): void {
	if (setting === 'system') {
		delete root.dataset.theme;
	} else {
		root.dataset.theme = setting;
	}
}
```

- [ ] **Step 6: Run the tests and see them pass**

Run: `bun run test`
Expected: 3 tests pass.

- [ ] **Step 7: Commit**

```bash
git add package.json bun.lock vite.config.ts src/lib/theme.ts src/lib/theme.test.ts
git commit -m "Add System/Light/Dark theme switching with tests"
```

---

### Task 4: MageIcons

**Files:**

- Modify: `vite.config.ts`, `tsconfig.json`, `package.json`

**Interfaces:**

- Produces: icon components imported as `import PinIcon from '~icons/mage/pin'`, rendered as `<PinIcon class="size-4" />`. They draw in `currentColor`.

- [ ] **Step 1: Install, and remove the unused typography plugin**

Run: `bun add -D unplugin-icons@^24.0.0 @iconify-json/mage@^1.2.4 && bun remove @tailwindcss/typography`

`@iconify-json/mage` holds the icon data. `unplugin-icons` turns `~icons/mage/<name>` imports into Svelte components at build time, so only the icons you import end up in the app.

- [ ] **Step 2: Add the plugin to `vite.config.ts`**

Add the import next to the others:

```ts
import Icons from 'unplugin-icons/vite';
```

and add it as the last entry of `plugins`:

```ts
// MageIcons compiled into the bundle: import X from '~icons/mage/<name>'.
Icons({ compiler: 'svelte', scale: 1 });
```

`scale: 1` makes an icon 1em by default. We size icons explicitly anyway (`size-4` = 16px, DESIGN.md's app size).

- [ ] **Step 3: Add the types to `tsconfig.json`**

Change the `types` line to:

```json
"types": ["$app/types", "node", "unplugin-icons/types/svelte"]
```

- [ ] **Step 4: Check that an icon compiles in runes mode**

Temporarily add this to the top of `src/routes/+page.svelte`:

```svelte
<script lang="ts">
	import PinIcon from '~icons/mage/pin';
</script>

<PinIcon class="size-4" />
```

Run: `bun run check && bun run build`
Expected: both succeed. If the build fails with an error about `$$props` or "legacy" syntax in a `~icons` module, the generated icon component isn't runes-compatible. Fix it by excluding virtual icon modules in the `runes` option of `vite.config.ts`:

```ts
runes: ({ filename }) =>
	filename.split(/[/\\]/).includes('node_modules') || filename.includes('~icons')
		? undefined
		: true;
```

Then rerun the command. Task 5 replaces this test page.

- [ ] **Step 5: Commit**

```bash
git add package.json bun.lock vite.config.ts tsconfig.json src/routes/+page.svelte
git commit -m "Add MageIcons via unplugin-icons, drop the unused typography plugin"
```

---

### Task 5: The `/dev/design` preview page

**Files:**

- Create: `src/routes/dev/design/+page.ts`, `src/routes/dev/design/+page.svelte`
- Modify: `src/routes/+page.svelte`

**Interfaces:**

- Consumes: every utility from Task 1, the fonts from Task 2, `applyTheme` and `ThemeSetting` from Task 3, and icons from Task 4.
- Produces: a page for checking any later design change in both themes. It is removed or kept as the design reference when Phase 1 ends.

- [ ] **Step 1: Keep the page out of release builds, `src/routes/dev/design/+page.ts`**

```ts
import { dev } from '$app/env';
import { error } from '@sveltejs/kit';

// A design reference for development only.
export function load() {
	if (!dev) error(404, 'Not found');
}
```

- [ ] **Step 2: Write `src/routes/dev/design/+page.svelte`**

```svelte
<script lang="ts">
	import { applyTheme, type ThemeSetting } from '#lib/theme.ts';
	import NoteTextIcon from '~icons/mage/note-text';
	import ChecklistNoteIcon from '~icons/mage/checklist-note';
	import PinIcon from '~icons/mage/pin';
	import PinFillIcon from '~icons/mage/pin-fill';
	import EyeIcon from '~icons/mage/eye';
	import EyeOffIcon from '~icons/mage/eye-off';
	import TrashIcon from '~icons/mage/trash';
	import SettingsIcon from '~icons/mage/settings';
	import SearchIcon from '~icons/mage/search';
	import MultiplyIcon from '~icons/mage/multiply';

	const themes: ThemeSetting[] = ['system', 'light', 'dark'];
	let theme: ThemeSetting = $state('system');

	const surfaces = ['canvas', 'surface', 'surface-sunken', 'fill', 'backdrop'];
	const inks = ['ink', 'ink-muted', 'ink-subtle', 'ink-disabled'];
	const signals = ['accent', 'accent-ink', 'focus-ring', 'danger', 'success'];
	const papers = ['yellow', 'mint', 'sky', 'pink', 'lilac', 'peach'];
	const types = [
		'type-display-md',
		'type-headline',
		'type-title',
		'type-body-lg',
		'type-body',
		'type-body-strong',
		'type-caption',
		'type-label',
		'type-button',
		'type-kbd',
		'type-note-body'
	];
	const icons = [
		NoteTextIcon,
		ChecklistNoteIcon,
		PinIcon,
		PinFillIcon,
		EyeIcon,
		EyeOffIcon,
		TrashIcon,
		SettingsIcon,
		SearchIcon,
		MultiplyIcon
	];
</script>

<main class="min-h-screen space-y-6 bg-canvas p-6 text-ink">
	<header class="flex items-center justify-between">
		<span class="type-wordmark-md">Stucky</span>
		<div class="flex gap-1 rounded-md border border-hairline bg-surface-sunken p-0.5 shadow-sunken">
			{#each themes as option (option)}
				<button
					class={[
						'rounded-sm px-2.5 py-1 type-button capitalize',
						theme === option
							? 'border border-hairline-strong bg-linear-to-b from-raised-top to-raised-bottom text-ink shadow-raised'
							: 'text-ink-muted'
					]}
					onclick={() => {
						theme = option;
						applyTheme(option);
					}}
				>
					{option}
				</button>
			{/each}
		</div>
	</header>

	<section class="space-y-3 rounded-lg bg-surface p-5 shadow-card">
		<h2 class="type-title">Colours</h2>
		{#each [surfaces, inks, signals] as group, i (i)}
			<div class="flex flex-wrap gap-3">
				{#each group as name (name)}
					<div class="w-28 space-y-1">
						<div
							class="h-10 rounded-md border border-hairline"
							style:background="var(--{name})"
						></div>
						<p class="type-caption text-ink-subtle">{name}</p>
					</div>
				{/each}
			</div>
		{/each}
	</section>

	<section class="space-y-3 rounded-lg bg-surface p-5 shadow-card">
		<h2 class="type-title">Type</h2>
		{#each types as name (name)}
			<p class={name}>{name}: Pack a bag for the weekend</p>
		{/each}
		<p class="type-wordmark-sm">Stucky</p>
	</section>

	<section class="space-y-3 rounded-lg bg-surface p-5 shadow-card">
		<h2 class="type-title">Elevation</h2>
		<div class="flex flex-wrap gap-4">
			<div
				class="rounded-md border border-hairline bg-surface-sunken p-4 type-caption shadow-sunken"
			>
				sunken
			</div>
			<div
				class="rounded-md border border-hairline-strong bg-linear-to-b from-raised-top to-raised-bottom p-4 type-caption shadow-raised"
			>
				raised
			</div>
			<div class="rounded-lg bg-surface p-4 type-caption shadow-card">card</div>
			<div class="rounded-lg bg-surface p-4 type-caption shadow-floating">floating</div>
			<button
				class="h-8 rounded-md border border-accent-edge bg-linear-to-b from-accent to-accent-bottom px-3 type-button text-on-accent shadow-primary"
			>
				New note
			</button>
		</div>
	</section>

	<section class="space-y-3 rounded-lg bg-surface p-5 shadow-card">
		<h2 class="type-title">Icons</h2>
		<div class="flex gap-3 text-ink-subtle">
			{#each icons as Icon, i (i)}
				<Icon class="size-4" />
			{/each}
		</div>
	</section>

	<section class="space-y-3">
		<h2 class="type-title">Note paper</h2>
		<div class="flex flex-wrap gap-4">
			{#each papers as paper (paper)}
				<div
					class="w-44 rounded-md p-3.5 type-note-body text-note-ink shadow-note"
					style:background="var(--paper-{paper})"
				>
					<p class="capitalize">{paper}</p>
					<p class="opacity-60">Secondary text at 60%</p>
				</div>
			{/each}
		</div>
	</section>
</main>
```

- [ ] **Step 3: Replace `src/routes/+page.svelte`**

It becomes the Dashboard in chunk 7. Until then it's a placeholder that links to the preview in dev.

```svelte
<script lang="ts">
	import { dev } from '$app/env';
	import { resolve } from '$app/paths';
</script>

<main class="grid min-h-screen place-content-center gap-3 text-center">
	<span class="type-wordmark-md">Stucky</span>
	{#if dev}
		<a class="type-body text-accent-ink underline underline-offset-2" href={resolve('/dev/design')}>
			Design tokens
		</a>
	{/if}
</main>
```

- [ ] **Step 4: Run the automated checks**

Run: `npx @sveltejs/mcp svelte-autofixer "./src/routes/dev/design/+page.svelte"`, then the same for `./src/routes/+page.svelte`
Expected: no issues reported for either file.

Run: `bun run check && bun run lint && bun run test && bun run build`
Expected: all pass.

- [ ] **Step 5: Check it by eye in the app**

Run: `bun tauri dev`, then click "Design tokens".

- [ ] A light grey canvas with white cards lifted on soft shadows
- [ ] Headings and labels are in Google Sans Flex, the "type-note-body" line and the note cards are in the rounder Parkinsans, and "Stucky" is in the heavy Boldonse
- [ ] Ten outline icons, no boxes or missing glyphs
- [ ] "Dark" turns every surface dark, with dark papers and light note ink; "Light" turns it back
- [ ] "System" follows Windows: switch Settings > Personalisation > Colours > "Choose your mode" and the page changes without a reload
- [ ] Tab through the theme buttons: a 2px amber focus ring appears

- [ ] **Step 6: Commit**

```bash
git add src/routes/dev src/routes/+page.svelte
git commit -m "Add the dev-only /dev/design token preview page"
```
