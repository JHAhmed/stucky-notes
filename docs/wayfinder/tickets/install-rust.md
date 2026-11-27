---
title: Install the Rust toolchain
type: task
status: closed
assignee: claude
blocked_by: []
---

## Question

Nothing to decide: Rust must be installed before any Tauri code can run. (HITL: you run it.)

Checklist:

1. `winget install Rustlang.Rustup`
2. Open a new terminal, then `rustc --version` and `cargo --version`
3. VS Build Tools 2022 (C++) and WebView2 are already installed

## Resolution

Installed: rustc / cargo 1.100.0, toolchain `stable-x86_64-pc-windows-msvc`. Meets Tauri 2.12's Rust ≥ 1.90 requirement.
