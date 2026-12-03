import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

// Where daily backups stand (R-04). Rust owns the folder and the schedule
// (src-tauri/src/daily.rs) and announces every change as `backup:status`.
export type DailyStatus = {
	/** Null while daily backups are off. */
	folder: string | null;
	/** When the last one was written. */
	last: number | null;
	/** Why the last try failed, in sentences. Null once one works. */
	problem: string | null;
};

export const NO_DAILY: DailyStatus = { folder: null, last: null, problem: null };

export const dailyStatus = () => invoke<DailyStatus>('daily_status');

/** Rust shows the picker, then backs up. Nothing changes if you cancel. */
export const chooseDailyFolder = () => invoke<void>('choose_daily_folder');

export const stopDailyBackups = () => invoke<void>('stop_daily_backups');

/** Resolves to a stop function. */
export function onDailyStatus(handler: (status: DailyStatus) => void): Promise<() => void> {
	return listen<DailyStatus>('backup:status', ({ payload }) => handler(payload));
}
