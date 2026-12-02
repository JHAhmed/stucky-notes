// A note's header: you drag the window by it, and a double-click on it opens
// the title (O-01).

/** How far a held press moves before it's a drag: Windows' own SM_CXDRAG. */
const DRAG_SLOP = 4;

/** Whether a press landed on the header itself or its title, not on a button,
 *  the title's field or the open menu. */
export function onHeaderSpace(event: Event): boolean {
	return !(event.target as Element).closest('button, input, [popover]');
}

/**
 * An attachment for a note window's header: a press on it drags the window,
 * but only once the pointer moves. Tauri's drag region starts Windows' move
 * loop on the press itself, and that loop eats the second click of a
 * double-click, so a double-click never reached the page.
 */
export function dragsWindow(startDragging: () => void) {
	return (header: HTMLElement) => {
		let from: { x: number; y: number } | null = null;

		function down(event: MouseEvent) {
			if (event.button !== 0 || !onHeaderSpace(event)) return;
			// Keeps the caret where it was, and a double-click from selecting.
			event.preventDefault();
			from = { x: event.screenX, y: event.screenY };
		}

		// On the window, so a quick move that leaves the 20px header still drags.
		function move(event: MouseEvent) {
			if (!from) return;
			if ((event.buttons & 1) === 0) {
				from = null;
				return;
			}
			if (Math.hypot(event.screenX - from.x, event.screenY - from.y) < DRAG_SLOP) return;
			from = null;
			startDragging();
		}

		function up() {
			from = null;
		}

		header.addEventListener('mousedown', down);
		window.addEventListener('mousemove', move);
		window.addEventListener('mouseup', up);
		return () => {
			header.removeEventListener('mousedown', down);
			window.removeEventListener('mousemove', move);
			window.removeEventListener('mouseup', up);
		};
	};
}
