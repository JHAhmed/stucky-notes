import Database from '@tauri-apps/plugin-sql';
import type { Db } from './notes';

// Rust opens notes.db at startup and runs the migrations (the "preload" in
// tauri.conf.json); get() just points at that shared connection.
// Never call db.close(): it would close the database for every window.
export const db: Db = Database.get('sqlite:notes.db');
