// Drag to reorder (L-02): a press on a row's grip lifts the row once it moves
// 4px. The rows it passes slide aside, and letting go drops it in the gap.
// Escape puts it back.

const DRAG_SLOP = 4; // Windows' SM_CXDRAG, as in note-header.ts.
const EDGE = 32; // Near the list's top or bottom, it scrolls.
const SCROLL_STEP = 8; // px per frame.

/** The index a row dragged `dy` px from index `from` would drop at. */
export function dropIndex(from: number, dy: number, rowHeight: number, count: number): number {
	return Math.max(0, Math.min(count - 1, from + Math.round(dy / rowHeight)));
}

type Drag = {
	row: HTMLElement;
	rows: HTMLElement[];
	from: number;
	to: number;
	startY: number;
	startScroll: number;
	y: number;
	lifted: boolean;
	frame: number;
};

/** An attachment for the list's `ul`: drags a row by its `[data-grip]`. */
export function dragRows(onmove: (id: string, to: number) => void) {
	return (list: HTMLElement) => {
		let drag: Drag | null = null;

		const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

		// The dragged row follows the pointer (and the list's scroll); the rows
		// between where it was and where it would drop make room.
		function layout(drag: Drag) {
			const height = drag.row.offsetHeight;
			const dy = drag.y - drag.startY + (list.scrollTop - drag.startScroll);
			drag.to = dropIndex(drag.from, dy, height, drag.rows.length);
			drag.row.style.transform = `translateY(${dy}px)`;
			drag.rows.forEach((row, i) => {
				if (row === drag.row) return;
				const up = drag.from < drag.to && i > drag.from && i <= drag.to;
				const down = drag.from > drag.to && i >= drag.to && i < drag.from;
				row.style.transition = still() ? '' : 'transform 160ms ease-out';
				row.style.transform = up
					? `translateY(${-height}px)`
					: down
						? `translateY(${height}px)`
						: '';
			});
		}

		function scroll() {
			if (!drag) return;
			const box = list.getBoundingClientRect();
			const near = drag.y < box.top + EDGE ? -1 : drag.y > box.bottom - EDGE ? 1 : 0;
			if (near !== 0) {
				list.scrollTop += near * SCROLL_STEP;
				layout(drag);
			}
			drag.frame = requestAnimationFrame(scroll);
		}

		// Clears every transform with no transition before the move, so the
		// rows don't slide back when the list redraws in its new order.
		function end(drop: boolean) {
			if (!drag) return;
			const { row, rows, from, to, lifted, frame } = drag;
			drag = null;
			cancelAnimationFrame(frame);
			for (const each of rows) {
				each.style.transition = '';
				each.style.transform = '';
			}
			delete row.dataset.dragging;
			document.documentElement.style.cursor = '';
			if (drop && lifted && to !== from && row.dataset.noteId) onmove(row.dataset.noteId, to);
		}

		function down(event: PointerEvent) {
			const grip = (event.target as Element).closest('[data-grip]');
			const row = grip?.closest('li');
			if (!row || event.button !== 0) return;
			// No text selection, and no focus change, from the press.
			event.preventDefault();
			const rows = [...list.querySelectorAll<HTMLElement>(':scope > li')];
			const from = rows.indexOf(row);
			drag = {
				row,
				rows,
				from,
				to: from,
				startY: event.clientY,
				startScroll: list.scrollTop,
				y: event.clientY,
				lifted: false,
				frame: 0
			};
		}

		function move(event: PointerEvent) {
			if (!drag) return;
			if ((event.buttons & 1) === 0) {
				end(false);
				return;
			}
			drag.y = event.clientY;
			if (!drag.lifted) {
				if (Math.abs(drag.y - drag.startY) < DRAG_SLOP) return;
				drag.lifted = true;
				drag.row.dataset.dragging = '';
				// The grabbing hand stays while the pointer is off the grip.
				document.documentElement.style.cursor = 'grabbing';
				drag.frame = requestAnimationFrame(scroll);
			}
			layout(drag);
		}

		function key(event: KeyboardEvent) {
			if (drag?.lifted && event.key === 'Escape') {
				// Before the Dashboard's Escape, which would close the pane.
				event.preventDefault();
				event.stopPropagation();
				end(false);
			}
		}

		const up = () => end(true);
		const cancel = () => end(false);
		list.addEventListener('pointerdown', down);
		// On the window: a drag that leaves the list still follows.
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', up);
		window.addEventListener('pointercancel', cancel);
		window.addEventListener('keydown', key, true);
		return () => {
			end(false);
			list.removeEventListener('pointerdown', down);
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', up);
			window.removeEventListener('pointercancel', cancel);
			window.removeEventListener('keydown', key, true);
		};
	};
}
