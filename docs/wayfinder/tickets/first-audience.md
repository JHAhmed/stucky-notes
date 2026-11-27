---
title: Who the first release is for
type: grilling
status: closed
assignee: claude
blocked_by: []
---

## Question

Is v1 a public release, or for the author and a few friends?

## Resolution

**Author and a few friends first.**

- Code signing (paid certificate or Azure Trusted Signing) waits until a public release; testers click through SmartScreen.
- `tauri-plugin-updater` still goes in early. Its signing key is free and separate from Windows code signing.
