<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { openUrl } from '@tauri-apps/plugin-opener';
	import CheckIcon from '~icons/mage/check';
	import { findLinks, linkAt, type Link } from '../links';
	import type { NoteKind } from '../notes';
	import type { Caret } from './handle';
	import type { Change, NoteHistory, Snapshot } from './history';
	import {
		cutRow,
		indentRow,
		insertText,
		mergeWithPrevious,
		moveRow,
		outdentRow,
		parseRows,
		progress,
		removeRow,
		serializeRows,
		toggleRow,
		type Edit,
		type Row
	} from '../rows';

	type Props = {
		kind: NoteKind;
		content: string;
		// The Dashboard shows trashed notes read-only.
		readonly?: boolean;
		onchange: (content: string) => void;
		/** Escape in the text. Without it, Escape is left to the page. */
		onescape?: () => void;
		/** The note's undo steps. Without it, the editor has no undo. */
		history?: NoteHistory;
		/** Undo or redo picked a step: load it, as if the note had been reloaded. */
		onrestore?: (snapshot: Snapshot) => void;
	};

	let { kind, content, readonly = false, onchange, onescape, history, onrestore }: Props = $props();

	// The editor owns its rows from here on. The parent remounts it to load
	// other content, so reading the props once (untracked) is intended.
	const initial = untrack(() => parseRows(content, kind));
	let rows: Row[] = $state(initial);
	let lastSent = untrack(() => serializeRows(initial, kind));
	// What's loaded now. If another window changed the note, its old steps go.
	untrack(() => history?.loaded({ content, kind }));
	// What the next change will be, noted just before it happens (keydown,
	// beforeinput, paste, a tick), with the caret from before it.
	let pending: {
		caret: Caret | null;
		type: Change['type'];
		row: number;
		boundary?: boolean;
	} | null = null;
	const checklist = $derived(kind === 'checklist');
	const readonlyRow = 'min-w-0 flex-1 wrap-break-word whitespace-pre-wrap';
	let list: HTMLElement | undefined = $state();

	// After every change: repaint the link underlines and report new content.
	$effect(() => {
		const next = serializeRows(rows, kind);
		paintLinks();
		if (next !== lastSent) {
			const before = lastSent;
			lastSent = next;
			untrack(() => remember(before, next));
			onchange(next);
		}
	});

	/** Records the step from before a change, so Ctrl+Z can go back to it. */
	function remember(before: string, after: string) {
		const change = pending ?? { caret: null, type: 'edit' as const, row: -1 };
		pending = null;
		history?.record(
			{ content: before, kind, caret: change.caret },
			{ content: after, kind },
			{ type: change.type, row: change.row, boundary: change.boundary, at: Date.now() }
		);
	}

	/** Undo (or redo) to the next step, which the page loads. */
	function step(redo: boolean, here: Caret | null): boolean {
		if (!history || !onrestore) return false;
		const now = { content: lastSent, kind, caret: here };
		const target = redo ? history.redo(now) : history.undo(now);
		if (!target) return false;
		// A step without a caret (a tick by mouse) puts it back where you are.
		onrestore({ ...target, caret: target.caret ?? here ?? { index: 0, offset: 0 } });
		return true;
	}

	/** Ctrl+Z from outside the text, such as the header. False if there's nothing to undo. */
	export function undo(): boolean {
		return step(false, caret());
	}

	export function redo(): boolean {
		return step(true, caret());
	}

	/** Character offsets of the selection inside a row's span. */
	function selectionIn(span: HTMLElement): [number, number] {
		const selection = getSelection();
		if (!selection?.rangeCount) return [0, 0];
		const range = selection.getRangeAt(0);
		const measure = (node: Node, offset: number) => {
			const before = document.createRange();
			before.selectNodeContents(span);
			before.setEnd(node, offset);
			return before.toString().length;
		};
		return [
			measure(range.startContainer, range.startOffset),
			measure(range.endContainer, range.endOffset)
		];
	}

	/** Applies a structural edit, then puts the caret where it says. */
	async function apply(edit: Edit | null) {
		if (!edit) return;
		rows = edit.rows;
		await tick();
		const span = list?.querySelector<HTMLElement>(`[data-row-id="${edit.focus.id}"]`);
		if (!span) return;
		span.focus();
		const node = span.firstChild ?? span;
		const offset = Math.min(edit.focus.offset, node.textContent?.length ?? 0);
		getSelection()?.collapse(node, offset);
	}

	/** Which row has the caret, by position, and where in it. Null without focus. */
	export function caret(): Caret | null {
		const spans = [...(list?.querySelectorAll<HTMLElement>('[data-row-id]') ?? [])];
		const index = spans.findIndex((span) => span === document.activeElement);
		if (index === -1) return null;
		return { index, offset: selectionIn(spans[index])[0] };
	}

	/** Puts the caret back where caret() said, after the editor was remounted. */
	export function placeCaret(at: Caret) {
		const spans = [...(list?.querySelectorAll<HTMLElement>('[data-row-id]') ?? [])];
		const span = spans[Math.min(at.index, spans.length - 1)];
		if (!span) return;
		span.focus();
		const node = span.firstChild ?? span;
		getSelection()?.collapse(node, Math.min(at.offset, node.textContent?.length ?? 0));
	}

	/**
	 * A press on the paper around the rows: below the last line, beside a short
	 * one, or in the margins. Puts the caret in the nearest row, as if you'd
	 * clicked its text; below the last row it goes to the end.
	 */
	export function focusNear(x: number, y: number) {
		if (readonly || !list) return;
		const spans = [...list.querySelectorAll<HTMLElement>('[data-row-id]')];
		const last = spans.at(-1);
		if (!last) return;
		const span = spans.find((each) => y <= each.getBoundingClientRect().bottom) ?? last;
		const rect = span.getBoundingClientRect();
		span.focus();
		const clamp = (value: number, low: number, high: number) =>
			Math.min(Math.max(value, low), high);
		const position =
			y <= rect.bottom
				? document.caretPositionFromPoint(
						clamp(x, rect.left + 1, rect.right - 1),
						clamp(y, rect.top + 1, rect.bottom - 1)
					)
				: null;
		if (position && span.contains(position.offsetNode)) {
			getSelection()?.collapse(position.offsetNode, position.offset);
		} else {
			const node = span.firstChild ?? span;
			getSelection()?.collapse(node, node.textContent?.length ?? 0);
		}
	}

	// The caret's line inside a wrapped row, for moving between rows with the arrows.
	function caretRect(): DOMRect | undefined {
		const selection = getSelection();
		return selection?.rangeCount ? selection.getRangeAt(0).getClientRects()[0] : undefined;
	}

	function onFirstLine(span: HTMLElement): boolean {
		const caret = caretRect();
		return !caret || caret.top - span.getBoundingClientRect().top < caret.height / 2;
	}

	function onLastLine(span: HTMLElement): boolean {
		const caret = caretRect();
		return !caret || span.getBoundingClientRect().bottom - caret.bottom < caret.height / 2;
	}

	function onkeydown(event: KeyboardEvent, i: number) {
		const span = event.currentTarget as HTMLElement;
		const row = rows[i];
		const [start, end] = selectionIn(span);
		const collapsed = start === end;

		// Ctrl+Z, and Ctrl+Y or Ctrl+Shift+Z: ours, never WebView2's, which acts on
		// the DOM behind the rows' backs. event.code, so any layout works.
		if (history && event.ctrlKey && !event.altKey && ['KeyZ', 'KeyY'].includes(event.code)) {
			event.preventDefault();
			step(event.code === 'KeyY' || event.shiftKey, { index: i, offset: start });
			return;
		}
		// Anything this key changes is an edit; typing says otherwise in beforeinput.
		pending = { caret: { index: i, offset: start }, type: 'edit', row: i };

		if (event.key === 'Escape' && onescape) {
			// Out of the text to the note's header. Tab can't do it: it indents.
			event.preventDefault();
			onescape();
		} else if (event.key === 'Enter' && event.ctrlKey && checklist) {
			// Ctrl+Enter ticks the item, like Notion. The checkboxes are out of the
			// Tab order, so this is the keyboard's way.
			event.preventDefault();
			rows = toggleRow(rows, i);
		} else if (event.key === 'Enter') {
			event.preventDefault();
			// Enter on an empty sub-task steps it back out, like most list editors.
			if (row.text === '' && row.indent === 1) void apply(outdentRow(rows, i, 0));
			else void apply(insertText(rows, i, start, end, '\n'));
		} else if (
			event.code === 'KeyX' &&
			event.ctrlKey &&
			!event.shiftKey &&
			!event.altKey &&
			collapsed
		) {
			// event.code, not event.key: the same key with Caps Lock on, or on a
			// Cyrillic or Greek layout.
			// Ctrl+X with nothing selected cuts the whole line, like VS Code. The
			// line break means pasting it back makes it a row of its own again.
			event.preventDefault();
			void navigator.clipboard.writeText(row.text + '\n').then(() => {
				const at = rows.findIndex((other) => other.id === row.id);
				if (at !== -1) void apply(cutRow(rows, at, start));
			});
		} else if (event.key === 'Tab') {
			event.preventDefault();
			void apply(event.shiftKey ? outdentRow(rows, i, start) : indentRow(rows, i, start));
		} else if (event.key === 'Backspace' && collapsed && start === 0) {
			if (row.text === '') {
				event.preventDefault();
				void apply(removeRow(rows, i));
			} else if (row.indent === 1) {
				event.preventDefault();
				void apply(outdentRow(rows, i, 0));
			} else if (i > 0) {
				event.preventDefault();
				void apply(mergeWithPrevious(rows, i));
			}
		} else if (
			event.key === 'Delete' &&
			collapsed &&
			start === row.text.length &&
			i < rows.length - 1
		) {
			// The mirror of Backspace: Delete at the end of a line joins the next one.
			event.preventDefault();
			void apply(mergeWithPrevious(rows, i + 1));
		} else if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
			// Alt+Up/Down moves the line, like VS Code; Alt+Shift does too, like Office.
			event.preventDefault();
			void apply(moveRow(rows, i, event.key === 'ArrowUp' ? -1 : 1, start));
		} else if (event.key === 'ArrowUp' && i > 0 && onFirstLine(span)) {
			event.preventDefault();
			void apply({ rows, focus: { id: rows[i - 1].id, offset: start } });
		} else if (event.key === 'ArrowDown' && i < rows.length - 1 && onLastLine(span)) {
			event.preventDefault();
			void apply({ rows, focus: { id: rows[i + 1].id, offset: start } });
		}
	}

	function onpaste(event: ClipboardEvent, i: number) {
		event.preventDefault();
		const text = event.clipboardData?.getData('text/plain') ?? '';
		const [start, end] = selectionIn(event.currentTarget as HTMLElement);
		pending = { caret: { index: i, offset: start }, type: 'edit', row: i };
		void apply(insertText(rows, i, start, end, text));
	}

	// Typing and deleting inside a line, before the browser changes it.
	function onbeforeinput(event: InputEvent, i: number) {
		const [start, end] = selectionIn(event.currentTarget as HTMLElement);
		if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo') {
			// The browser's own undo (a menu, not the keys, which keydown takes).
			event.preventDefault();
			step(event.inputType === 'historyRedo', { index: i, offset: start });
			return;
		}
		// Typed letters group into words, and deletes into runs. Typing over a
		// selection, or anything else (a drop, a spelling fix), is a step of its own.
		const typed = ['insertText', 'insertCompositionText'].includes(event.inputType);
		const deleted = event.inputType.startsWith('delete');
		const type = start !== end ? 'edit' : typed ? 'insert' : deleted ? 'delete' : 'edit';
		const boundary = type === 'insert' && /\s/.test(event.data ?? '');
		pending = { caret: { index: i, offset: start }, type, row: i, boundary };
	}

	function toggle(i: number) {
		pending = { caret: caret(), type: 'edit', row: i };
		rows = toggleRow(rows, i);
	}

	// Links: the CSS Custom Highlight API underlines character ranges without
	// touching the DOM, so typing and the caret are never disturbed.
	function rangeOf(span: HTMLElement, link: Link): Range | undefined {
		const node = span.firstChild;
		if (!(node instanceof Text) || link.end > node.length) return undefined;
		const range = new Range();
		range.setStart(node, link.start);
		range.setEnd(node, link.end);
		return range;
	}

	// One highlight for the whole page; several editors (the Dashboard) can
	// share it, so each adds and removes only its own ranges.
	function linkHighlight(): Highlight {
		let highlight = CSS.highlights.get('note-link');
		if (!highlight) {
			highlight = new Highlight();
			CSS.highlights.set('note-link', highlight);
		}
		return highlight;
	}

	let painted: Range[] = [];

	function unpaintLinks() {
		const highlight = linkHighlight();
		for (const range of painted) highlight.delete(range);
		painted = [];
	}

	function paintLinks() {
		if (!list) return;
		unpaintLinks();
		for (const span of list.querySelectorAll<HTMLElement>('[data-row-id]')) {
			// Typing can leave a row as several text nodes; ranges need one.
			span.normalize();
			for (const link of findLinks(span.textContent ?? '')) {
				const range = rangeOf(span, link);
				if (range) painted.push(range);
			}
		}
		const highlight = linkHighlight();
		for (const range of painted) highlight.add(range);
	}

	// Take this editor's underlines away when it unmounts.
	$effect(() => unpaintLinks);

	function linkUnder(event: MouseEvent, row: Row): Link | undefined {
		const span = event.currentTarget as HTMLElement;
		const position = document.caretPositionFromPoint(event.clientX, event.clientY);
		if (!position || !span.contains(position.offsetNode)) return undefined;
		return linkAt(findLinks(row.text), position.offset);
	}

	function onmousemove(event: MouseEvent, row: Row) {
		const span = event.currentTarget as HTMLElement;
		const link = linkUnder(event, row);
		span.title = link ? 'Ctrl+click to open' : '';
		const range = link && rangeOf(span, link);
		if (range) {
			const hovered = new Highlight(range);
			hovered.priority = 1;
			CSS.highlights.set('note-link-hover', hovered);
		} else {
			CSS.highlights.delete('note-link-hover');
		}
	}

	function onclick(event: MouseEvent, row: Row) {
		if (!event.ctrlKey) return;
		const link = linkUnder(event, row);
		if (!link) return;
		event.preventDefault();
		void openUrl(link.url);
	}
</script>

<div bind:this={list} class="flex flex-col select-text">
	{#each rows as row, i (row.id)}
		{@const count = checklist ? progress(rows, i) : null}
		<div class={['flex items-start gap-2 py-0.5', row.indent && (checklist ? 'pl-6' : 'pl-4')]}>
			{#if checklist}
				<button
					type="button"
					role="checkbox"
					aria-checked={row.done}
					aria-label={row.text || 'Empty task'}
					tabindex="-1"
					disabled={readonly}
					class={[
						// Centred on the first line at any text size: the line is 1.5em.
						'mt-[calc((1.5em-var(--spacing)*4)/2)] grid size-4 shrink-0 place-items-center rounded-xs border-[1.5px] border-note-ink',
						row.done && 'bg-note-ink'
					]}
					onclick={() => toggle(i)}>
					{#if row.done}<CheckIcon class="size-3 text-(--paper)" />{/if}
				</button>
			{/if}
			{#if readonly}
				<!-- bind:textContent needs a fixed contenteditable, so a read-only
				     row is a plain span (links are still underlined). -->
				<span
					data-row-id={row.id}
					class={[readonlyRow, checklist && row.done && 'line-through opacity-60']}>
					{row.text}
				</span>
			{:else}
				<span
					data-row-id={row.id}
					data-placeholder={rows.length === 1
						? checklist
							? 'Add a task'
							: 'Write something'
						: undefined}
					contenteditable="plaintext-only"
					role="textbox"
					tabindex="0"
					bind:textContent={row.text}
					class={[
						'min-w-0 flex-1 wrap-break-word whitespace-pre-wrap outline-none',
						checklist && row.done && 'line-through opacity-60'
					]}
					onkeydown={(event) => onkeydown(event, i)}
					onpaste={(event) => onpaste(event, i)}
					onbeforeinput={(event) => onbeforeinput(event, i)}
					onmousemove={(event) => onmousemove(event, row)}
					onmouseleave={() => CSS.highlights.delete('note-link-hover')}
					onclick={(event) => onclick(event, row)}></span>
			{/if}
			{#if count}
				<span class="type-caption tabular-nums opacity-60">{count.done}/{count.total}</span>
			{/if}
		</div>
	{/each}
</div>

<style>
	[data-placeholder]:empty::before {
		content: attr(data-placeholder);
		opacity: 0.45;
	}

	/* DESIGN.md links: note ink, 1px underline, thicker on hover. */
	:global(::highlight(note-link)) {
		text-decoration: underline 1px;
		text-underline-offset: 2px;
	}

	:global(::highlight(note-link-hover)) {
		text-decoration: underline 2px;
		text-underline-offset: 2px;
	}
</style>
