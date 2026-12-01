# Releasing

Releases are built by `.github/workflows/release.yml` when a `v*` tag is pushed. Installed copies update from the newest **published** release.

## One-time setup

1. `bun tauri signer generate -w "$HOME\.tauri\stucky-notes.key"`, with a password.
2. Back up `stucky-notes.key` and its password. Without them, installed copies can never update again.
3. Add the secrets:
   - `Get-Content "$HOME\.tauri\stucky-notes.key" -Raw | gh secret set TAURI_SIGNING_PRIVATE_KEY --repo JHAhmed/stucky-notes`
   - `gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD --repo JHAhmed/stucky-notes`
4. The public key (`stucky-notes.key.pub`) goes in `src-tauri/tauri.conf.json` under `plugins.updater.pubkey`.

## Cutting a release

Each release is built up on its own branch (`1.2`), with chunks merged into it. `main` stays at the latest release until the next one.

1. On the release branch, set the version in **both** `package.json` and `src-tauri/Cargo.toml` (for example `1.2.0`). Run `cargo check` in `src-tauri` so `Cargo.lock` picks it up, and commit all three.
2. Open a pull request from the release branch into `main`. Its CI run must be green; then merge it.
3. On the updated `main`: `git tag v1.2.0` and `git push origin v1.2.0`.
4. The Release workflow checks the tag, runs the same checks as CI, then builds and signs, and creates a **draft** release.
5. On GitHub, check the draft (installer, `latest.json`), write the notes and click **Publish**. Installed copies find it within 6 hours, or at their next launch.

A patch release (1.2.1) works the same way, from a branch cut from `main`.

The tag must match both versions, or the workflow stops.

## What CI checks

`.github/workflows/ci.yml` runs on every push and pull request, and again inside the Release workflow, before the job that holds the signing key:

- **Windows:** `bun run lint`, `bun run check`, `bun run build`, `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`, `bun run test`, and that `static/licenses/third-party.txt` is current.
- **macOS:** compile only (`cargo check --all-targets` and `cargo test`). Nothing runs the app on a Mac yet.

Rust comes from `src-tauri/rust-toolchain.toml`. The actions are pinned to commits; Dependabot opens a pull request each month to bump them.

After changing an npm or Cargo dependency, run `bun run build && bun run licences` and commit `static/licenses/third-party.txt`, or CI fails.

## Installing

Download `Stucky Notes_x.y.z_x64-setup.exe` from the release. Until the app is code-signed, Windows SmartScreen warns about it: choose **More info → Run anyway**.

A dev build (`bun tauri dev`) and an installed copy share the same data folder and the same single-instance lock. Quit the installed copy (tray → Quit) before running the dev build. Since 1.1 the dev build keeps its notes in `notes-dev.db`, so a new migration never reaches the real `notes.db` before its release.

A release with a new migration can't be undone by reinstalling the older version: the older app refuses a database with a migration it doesn't know. Say so in that release's notes.
