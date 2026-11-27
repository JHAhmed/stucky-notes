---
title: 'Stucky Notes: Phase 1 map'
label: wayfinder:map
---

## Destination

Phase 1 (the local Windows MVP) with every decision made, turned into an ordered chunk plan we can build and review one chunk at a time.

## Notes

- **Stack:** Tauri 2 + SvelteKit 3 as a static SPA (`adapter-static`, `ssr = false`), Bun, Windows 11.
- **Skills:** grilling tickets use `grilling`; research tickets use `research`; anything touching `.svelte` files uses `svelte-core-bestpractices` / `svelte-code-writer`.
- **Standing preferences:**
  - The author is new to Tauri: explain each step and the Tauri concept behind it.
  - Keep the code plain and easy to follow. Comment only where something is Tauri-specific.
  - No UI work before `DESIGN.md` exists. The author writes it.
  - The landing page lives in a separate repo.
- **Tracker (local markdown):**
  - Tickets live in `docs/wayfinder/tickets/`. Frontmatter holds `type`, `status` (open/closed), `assignee` (the claim) and `blocked_by` (ticket slugs).
  - The frontier is every open, unassigned ticket whose blockers are all closed.
  - Research findings go to `docs/research/` on `main`, not to throwaway branches, because parallel agents share one checkout.

## Decisions so far

- [RAM budget for open notes](tickets/ram-budget.md): about 400 MB at 20 notes; fallback is that only visible notes own a window
- [Supported Windows versions](tickets/supported-windows.md): Windows 11 only
- [Who the first release is for](tickets/first-audience.md): author and friends first; code signing deferred, updater early

## Not yet specified

- **Storage schema:** tables and columns. Needs the content format and note lifecycle first. Already fixed: UUIDs, `updated_at`, soft deletes.
- **Cross-window sync:** how an edit in the dashboard reaches an open note window, and the reverse.
- **Dashboard and Settings scope:** what each screen holds beyond the tray menu items.
- **First-run flow:** the autostart opt-in, and possibly a hotkey intro.
- **Export / import:** Markdown per note, a JSON backup, and whether import is needed.
- **Updater hosting:** where update files live (GitHub Releases or elsewhere).
- **Editor implementation:** waits on `DESIGN.md` and the content format.
- **Build order:** the final chunk plan, handed to `writing-plans`.

## Out of scope

- Phase 2: sign-in, cloud sync, macOS and Linux ports. Phase 1 only keeps the schema sync-ready.
- Phase 3: collaboration and shared lists.
- The landing page (separate repo).
