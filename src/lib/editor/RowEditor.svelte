<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { openUrl } from '@tauri-apps/plugin-opener';
	import CheckIcon from '~icons/mage/check';
	import { findLinks, linkAt, type Link } from '../links';
	import type { NoteKind } from '../notes';
	import {
		cutRow,
		indentRow,
		insertText,
		mergeWithPrevious,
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
	};

	let { kind, content, readonly = false, onchange }: Props = $props();

	// The editor owns its rows from here on. The parent remounts it to load
	// other content, so reading the props once (untracked) is intended.
	const initial = untrack(() => parseRows(content, kind));
	let rows: Row[] = $state(initial);
	let lastSent = untrack(() => serializeRows(initial, kind));
	const checklist = $derived(kind === 'checklist');
	const readonlyRow = 'min-w-0 flex-1 wrap-break-word whitespace-pre-wrap';
	let list: HTMLElement | undefined = $state();

	// After every change: repaint the link underlines and report new content.
	$effect(() => {
		const next = serializeRows(rows, kind);
		paintLinks();
		if (next !== lastSent) {
			lastSent = next;
			onchange(next);
		}
	});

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

		if (event.key === 'Enter') {
			event.preventDefault();
			// Enter on an empty sub-task steps it back out, like most list editors.
			if (row.text === '' && row.indent === 1) void apply(outdentRow(rows, i, 0));
			else void apply(insertText(rows, i, start, end, '\n'));
		} else if (event.key === 'x' && event.ctrlKey && collapsed) {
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
		void apply(insertText(rows, i, start, end, text));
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
					disabled={readonly}
					class={[
						'mt-1 grid size-4 shrink-0 place-items-center rounded-xs border-[1.5px] border-note-ink',
						row.done && 'bg-note-ink'
					]}
					onclick={() => (rows = toggleRow(rows, i))}>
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
