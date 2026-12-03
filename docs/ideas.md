# Ideas parking lot

Ideas we've deliberately set aside, plus the outline of Phase 3. The rest aren't planned for any phase. Revisit them when one starts to look useful.

Every idea here is also a row in [the backlog](backlog.md), with its decision from the owner's pass on 2026-12-01. Ideas that pass made Phase 2 work have left this file: collapsing a note to a strip (R-01), selecting and editing across rows (R-02), text size from the keyboard (R-03, changing the app-wide setting, not one note) and scheduled automatic backups (R-04). Their notes are in the backlog.

## Sign-in, sync and a web editor (Phase 3)

From the original plan in the README, moved here on 2026-11-28. Planned as Phase 2 until 2026-12-01, when it became Phase 3: Phase 2 is the macOS and Linux ports and the clean-up. The schema stays ready for it (UUIDs, `updated_at`, soft deletes).

- Optional sign-in with Better Auth on Cloudflare (Workers + D1) (P-03).
- Cloud sync: the local database stays the source of truth. Push and pull changes; when two copies conflict, the newer edit wins (P-04).
- Free for now; work out pricing later (P-05).
- Delete forever and Empty Trash remove rows for good, so sync needs tombstones: a migration (P-06).
- Maybe a web editor: your notes in a browser, on top of sign-in and sync (W-01).
- Lock down the webviews first (P-15, in Phase 2): no CSP, and raw SQL in every window.

## Collaboration (after Phase 3)

From the original plan in the README, moved here on 2026-11-28. Only once basic sync is stable (R-12).

- Shared to-do lists.
- Needs proper conflict handling (look at Yjs), invites, permissions and real-time updates.

## Frosted blur on Windows

Shelved in chunk 8: Windows' acrylic either fills the whole square window or leaves a faint border and turns solid when the note loses focus ([rounded-acrylic.md](research/rounded-acrylic.md)). Roadmap (R-07). On macOS it's Phase 2 (P-11), where vibrancy is native.

## Decided against

Not doing these. Don't raise them again unless something changes.

- **Fit a note to its content** (audit Q-19, backlog R-05): growing a note's window to fit its text, or a key to fit it once. Discarded on 2026-12-01.
