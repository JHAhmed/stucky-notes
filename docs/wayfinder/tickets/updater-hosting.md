---
title: Where app updates are published
type: grilling
status: closed
assignee:
blocked_by: []
---

## Question

Where the updater fetches new versions from (e.g. GitHub Releases), and whether the source repo is public or private, which affects that.

## Resolution

GitHub Releases. The repo will be **public**, so the updater reads releases from it directly. A GitHub Action builds, signs the update (Tauri's own updater key, not code signing) and publishes each release.
