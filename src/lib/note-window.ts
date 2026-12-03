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

export type Debounced = (() => void) & {
	/** Runs a waiting call now. Resolves when every call is done, at once if there's none. */
	flush(): Promise<void>;
	/** Drops a waiting call. One already running carries on. */
	cancel(): void;
	/** A call is waiting, or still running: a save on its way isn't saved yet (A-09). */
	pending(): boolean;
};

/** Calls fn once the calls stop for ms. fn may return a promise (a save), which flush hands back. */
export function debounce(fn: () => void | Promise<void>, ms: number): Debounced {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const running = new Set<Promise<void>>();
	const run = () => {
		timer = undefined;
		const result = fn();
		if (!result) return;
		const call: Promise<void> = result.finally(() => running.delete(call));
		running.add(call);
	};
	const later = () => {
		clearTimeout(timer);
		timer = setTimeout(run, ms);
	};
	return Object.assign(later, {
		async flush() {
			if (timer !== undefined) {
				clearTimeout(timer);
				run();
			}
			await Promise.all(running);
		},
		cancel() {
			clearTimeout(timer);
			timer = undefined;
		},
		pending() {
			return timer !== undefined || running.size > 0;
		}
	});
}

/** With `wake`, the note's "Hide until…" came: it comes back in front (R-09). */
export function openNoteWindow(id: string, focus = false, wake = false): Promise<void> {
	return invoke('open_note', { id, focus, wake });
}

/**
 * Opens each note's window in turn. One that fails is logged and skipped, so
 * a single broken note can't keep the rest closed. Returns how many failed.
 */
export async function openNoteWindows(
	ids: string[],
	{ wake = false }: { wake?: boolean } = {}
): Promise<number> {
	let failed = 0;
	for (const id of ids) {
		try {
			await openNoteWindow(id, false, wake);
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

/** Tells Rust's timer a hidden note is due back at `at` (R-09). */
export function scheduleWake(at: number): Promise<void> {
	return invoke('schedule_wake', { at });
}

/**
 * A woken desktop note: raised above your windows without focus, and sunk
 * again once you click anywhere else (R-09).
 */
export function bringBack(): Promise<void> {
	return invoke('bring_back');
}

/** A desktop note rises while focused and sinks when it loses focus. */
export function setNoteRaised(raised: boolean): Promise<void> {
	return invoke('set_note_raised', { raised });
}
