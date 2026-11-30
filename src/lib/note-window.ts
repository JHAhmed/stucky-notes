import { invoke } from '@tauri-apps/api/core';
import type { Monitor } from '@tauri-apps/api/window';
import type { Note, NoteLayer } from './notes';
import type { Screen } from './placement';

/** A window rect in physical pixels. */
export type Placement = { x: number; y: number; width: number; height: number };

/** The note's saved rect, or null if it has never been placed. */
export function savedPlacement(note: Note): Placement | null {
	const { x, y, width, height } = note;
	if (x === null || y === null || width === null || height === null) return null;
	return { x, y, width, height };
}

/** A Tauri monitor as the plain shape the placement functions use. */
export function toScreen(monitor: Monitor): Screen {
	const { position, size } = monitor.workArea;
	return {
		workArea: { x: position.x, y: position.y, width: size.width, height: size.height },
		scale: monitor.scaleFactor
	};
}

export function otherLayer(layer: NoteLayer): NoteLayer {
	return layer === 'top' ? 'desktop' : 'top';
}

export type Debounced = (() => void) & { flush(): void; cancel(): void; pending(): boolean };

/** Wraps fn so it runs once, ms after the last call. flush() runs a waiting call now; cancel() drops it; pending() says whether one is waiting. */
export function debounce(fn: () => void, ms: number): Debounced {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const run = () => {
		timer = undefined;
		fn();
	};
	const later = () => {
		clearTimeout(timer);
		timer = setTimeout(run, ms);
	};
	return Object.assign(later, {
		flush() {
			if (timer === undefined) return;
			clearTimeout(timer);
			run();
		},
		cancel() {
			clearTimeout(timer);
			timer = undefined;
		},
		pending() {
			return timer !== undefined;
		}
	});
}

// The Rust commands in src-tauri/src/notes.rs. invoke() calls a Rust command
// by name; Tauri turns the argument object into the command's parameters.

/** focus: bring the note forward (an explicit Open), not just show it. */
export function openNoteWindow(id: string, focus = false): Promise<void> {
	return invoke('open_note', { id, focus });
}

/**
 * Opens each note's window in turn. One that fails is logged and skipped, so
 * a single broken note can't keep the rest closed. Returns how many failed.
 */
export async function openNoteWindows(ids: string[]): Promise<number> {
	let failed = 0;
	for (const id of ids) {
		try {
			await openNoteWindow(id);
		} catch (error) {
			failed += 1;
			const message = `Couldn't open note ${id}: ${String(error)}`;
			await invoke('report_error', { message }).catch(() => {});
		}
	}
	return failed;
}

export function closeNoteWindow(id: string): Promise<void> {
	return invoke('close_note', { id });
}

/**
 * Applies the layer to the calling note window and shows it. Without focus,
 * a note that opens while you're in the Dashboard leaves the Dashboard in
 * front (only the first show can take it; later calls never do).
 */
export function setNoteLayer(layer: NoteLayer, focus = false): Promise<void> {
	return invoke('set_note_layer', { layer, focus });
}

/** A desktop note rises while focused and sinks when it loses focus. */
export function setNoteRaised(raised: boolean): Promise<void> {
	return invoke('set_note_raised', { raised });
}
