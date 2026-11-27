import { invoke } from '@tauri-apps/api/core';
import type { Note, NoteLayer } from './notes';

/** A window rect in physical pixels. */
export type Placement = { x: number; y: number; width: number; height: number };

/** The note's saved rect, or null if it has never been placed. */
export function savedPlacement(note: Note): Placement | null {
	const { x, y, width, height } = note;
	if (x === null || y === null || width === null || height === null) return null;
	return { x, y, width, height };
}

export function otherLayer(layer: NoteLayer): NoteLayer {
	return layer === 'top' ? 'desktop' : 'top';
}

/** Wraps fn so it runs once, ms after the last call. */
export function debounce(fn: () => void, ms: number): () => void {
	let timer: ReturnType<typeof setTimeout> | undefined;
	return () => {
		clearTimeout(timer);
		timer = setTimeout(fn, ms);
	};
}

// The Rust commands in src-tauri/src/notes.rs. invoke() calls a Rust command
// by name; Tauri turns the argument object into the command's parameters.

export function openNoteWindow(id: string): Promise<void> {
	return invoke('open_note', { id });
}

export function closeNoteWindow(id: string): Promise<void> {
	return invoke('close_note', { id });
}

/** Applies the layer to the calling note window and shows it. */
export function setNoteLayer(layer: NoteLayer): Promise<void> {
	return invoke('set_note_layer', { layer });
}
