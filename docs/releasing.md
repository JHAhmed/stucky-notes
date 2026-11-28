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

1. On `main`, set `version` in `package.json` (for example `0.1.1`) and commit.
2. `git tag v0.1.1` and `git push origin main v0.1.1`.
3. The Release workflow tests, builds and signs, then creates a **draft** release.
4. On GitHub, check the draft (installer, `latest.json`), write the notes and click **Publish**. Installed copies find it within 6 hours, or at their next launch.

The tag must match `package.json`, or the workflow stops.

## Installing

Download `Stucky Notes_x.y.z_x64-setup.exe` from the release. Until the app is code-signed, Windows SmartScreen warns about it: choose **More info → Run anyway**.

A dev build (`bun tauri dev`) and an installed copy share the same notes database and the same single-instance lock. Quit the installed copy (tray → Quit) before running the dev build.
