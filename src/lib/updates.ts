import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

// Where updating stands. Rust owns it (src-tauri/src/updates.rs) and
// announces every change as `update:status`.
export type UpdateStatus =
	| { state: 'off' }
	| { state: 'unknown' }
	| { state: 'checking' }
	| { state: 'upToDate' }
	| { state: 'ready'; version: string; installFailed: boolean }
	| { state: 'failed' };

export const updateStatus = () => invoke<UpdateStatus>('update_status');

/** Resolves once the check, and any download, is done. */
export const checkForUpdates = () => invoke<UpdateStatus>('check_for_updates');

/** Saves every note, then installs the waiting update and starts it. */
export const installUpdate = () => invoke<void>('install_update');

/** Resolves to a stop function. */
export function onUpdateStatus(handler: (status: UpdateStatus) => void): Promise<() => void> {
	return listen<UpdateStatus>('update:status', ({ payload }) => handler(payload));
}
