import Database from '@tauri-apps/plugin-sql';
import type { Db } from './notes';

// Rust opens the database at startup and runs the migrations (the "preload"
// in tauri.conf.json); get() just points at that shared connection.
// Never call db.close(): it would close the database for every window.
// A dev run uses notes-dev.db, so a new migration can't upgrade the real
// notes.db under the installed app (DATABASE in src-tauri/src/lib.rs).
export const db: Db = Database.get(import.meta.env.DEV ? 'sqlite:notes-dev.db' : 'sqlite:notes.db');
