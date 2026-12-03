import { afterEach, describe, expect, it, vi } from 'vitest';
import { debounce, otherLayer, savedPlacement } from './note-window';
import type { Note } from './notes';

const note = (changes: Partial<Note> = {}): Note => ({
	id: 'n1',
	kind: 'text',
	content: '',
	color: 'yellow',
	layer: 'desktop',
	visible: true,
	x: null,
	y: null,
	width: null,
	height: null,
	scale: null,
	homeX: null,
	homeY: null,
	homeMonitor: null,
	hideCompleted: false,
	title: '',
	wakeAt: null,
	position: 0,
	createdAt: 0,
	updatedAt: 0,
	editedAt: 0,
	deletedAt: null,
	...changes
});

describe('savedPlacement', () => {
	it('is null for a note that was never placed', () => {
		expect(savedPlacement(note())).toBeNull();
	});

	it('is null when any part of the rect is missing', () => {
		expect(savedPlacement(note({ x: 10, y: 20, width: 300 }))).toBeNull();
	});

	it('returns the saved rect', () => {
		// A negative x is a note on a monitor left of the main one.
		expect(savedPlacement(note({ x: -5, y: 20, width: 300, height: 280 }))).toEqual({
			x: -5,
			y: 20,
			width: 300,
			height: 280
		});
	});
});

describe('otherLayer', () => {
	it('swaps desktop and top', () => {
		expect(otherLayer('desktop')).toBe('top');
		expect(otherLayer('top')).toBe('desktop');
	});
});

describe('debounce', () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it('runs once, after the calls stop for the given time', () => {
		vi.useFakeTimers();
		const fn = vi.fn();
		const later = debounce(fn, 400);

		later();
		vi.advanceTimersByTime(300);
		later();
		vi.advanceTimersByTime(300);
		expect(fn).not.toHaveBeenCalled();

		vi.advanceTimersByTime(100);
		expect(fn).toHaveBeenCalledOnce();
	});

	it('flush runs a waiting call at once, and only once', () => {
		vi.useFakeTimers();
		const fn = vi.fn();
		const later = debounce(fn, 400);

		later();
		void later.flush();
		expect(fn).toHaveBeenCalledOnce();
		vi.advanceTimersByTime(400);
		expect(fn).toHaveBeenCalledOnce();
		void later.flush();
		expect(fn).toHaveBeenCalledOnce();
	});

	// C-15: Quit waits for the write itself, not just for it to start.
	it('flush hands back the write, so it can be waited for', async () => {
		vi.useFakeTimers();
		let finish = () => {};
		const write = new Promise<void>((resolve) => (finish = resolve));
		const later = debounce(() => write, 400);

		later();
		let done = false;
		const flushed = later.flush().then(() => (done = true));
		await Promise.resolve();
		expect(done).toBe(false);
		finish();
		await flushed;
		expect(done).toBe(true);
	});

	// A-09: a save on its way isn't saved yet.
	it('counts a call that is still running', async () => {
		vi.useFakeTimers();
		let finish = () => {};
		const write = new Promise<void>((resolve) => (finish = resolve));
		const later = debounce(() => write, 400);

		later();
		vi.advanceTimersByTime(400);
		expect(later.pending()).toBe(true);
		let done = false;
		const flushed = later.flush().then(() => (done = true));
		await vi.advanceTimersByTimeAsync(0);
		expect(done).toBe(false);
		finish();
		await flushed;
		expect(later.pending()).toBe(false);
	});

	it('is done with a call that failed, and hands its error to flush', async () => {
		const later = debounce(() => Promise.reject(new Error('locked')), 400);
		later();
		await expect(later.flush()).rejects.toThrow('locked');
		expect(later.pending()).toBe(false);
	});

	it('flush with nothing waiting resolves at once', async () => {
		const later = debounce(() => {}, 400);
		await expect(later.flush()).resolves.toBeUndefined();
	});

	it('cancel drops a waiting call', () => {
		vi.useFakeTimers();
		const fn = vi.fn();
		const later = debounce(fn, 400);

		later();
		later.cancel();
		vi.advanceTimersByTime(400);
		expect(fn).not.toHaveBeenCalled();
	});

	it('pending says whether a call is waiting', () => {
		vi.useFakeTimers();
		const later = debounce(() => {}, 400);

		expect(later.pending()).toBe(false);
		later();
		expect(later.pending()).toBe(true);
		vi.advanceTimersByTime(400);
		expect(later.pending()).toBe(false);
		later();
		void later.flush();
		expect(later.pending()).toBe(false);
	});
});
