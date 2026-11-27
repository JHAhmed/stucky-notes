---
title: Multi-window plumbing and version compatibility
type: research
status: closed
assignee: claude
blocked_by: []
---

## Question

How do many runtime-created windows work in Tauri 2: capabilities and permissions for dynamic window labels (`note-*`), one SQLite connection shared by all windows (`tauri-plugin-sql`), and cross-window sync with events? Also: current Tauri 2 versions and their compatibility with SvelteKit 3, Vite 8 and Bun.

Findings: docs/research/multi-window.md

## Resolution

- A capability with `"windows": ["note-*"]` covers windows created at runtime. Most window actions and SQL writes (`allow-execute`) need explicit permissions.
- Create note windows from one `async` Rust command (`open_note`), since the tray, hotkey and single-instance plugins all fire in Rust. Use label `note-<id>` and URL `/note/<id>`; SPA routing works with the existing `fallback: 'index.html'`.
- `tauri-plugin-sql`: preload `sqlite:notes.db` in config and call `Database.get()` in each window. The plugin has **no safe transactions**, so keep every write one statement (UPSERT). Move writes to Rust if multi-step writes are needed later.
- Sync: after each write, `emit('note:changed', { id, from })`; every window re-reads and ignores its own events. Settings sync comes free via `store://change`.
- Versions: tauri 2.12.7, cli 2.12.6, api 2.12.5; Rust ≥ 1.90; stay on `^2`. No known issues with SvelteKit 3, Vite 8 or Bun. The official SvelteKit guide is outdated (it uses `svelte.config.js`); use `devUrl` port 1420 and `frontendDist: ../build`.
- A tray app must stop Tauri quitting when the last window closes (`prevent_exit`).
