import { emit, listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';

// After saving a note, a window announces it; the others reload it.
// The sender's label lets each window skip its own announcements.

type NoteChanged = { id: string; from: string };

export function announceChange(id: string): Promise<void> {
	const payload: NoteChanged = { id, from: getCurrentWindow().label };
	return emit('note:changed', payload);
}

/** Calls handler with the id of every note another window changes. Resolves to a stop function. */
export function onNoteChanged(handler: (id: string) => void): Promise<() => void> {
	const me = getCurrentWindow().label;
	return listen<NoteChanged>('note:changed', ({ payload }) => {
		if (payload.from !== me) handler(payload.id);
	});
}
