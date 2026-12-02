<script lang="ts">
	import { tick } from 'svelte';
	import type { Note } from '../notes';
	import NoteRow from './NoteRow.svelte';
	import { dragRows } from './row-drag';

	type Props = {
		rows: Note[];
		selectedId: string | null;
		inTrash: boolean;
		compact: boolean;
		now: number;
		/** Your order: rows can be moved (L-02). */
		reorderable: boolean;
		onselect: (note: Note) => void;
		onshow: (note: Note) => void;
		onvisible: (note: Note) => void;
		onlayer: (note: Note) => void;
		ontrash: (note: Note) => void;
		onrestore: (note: Note) => void;
		ondelete: (note: Note) => void;
		/** Move a note to index `to` of the rows shown. */
		onmove: (id: string, to: number) => void;
	};

	let {
		rows,
		selectedId,
		inTrash,
		compact,
		now,
		reorderable,
		onselect,
		onshow,
		onvisible,
		onlayer,
		ontrash,
		onrestore,
		ondelete,
		onmove
	}: Props = $props();

	// For screen readers: where a moved note went, or why it didn't move.
	let said = $state('');

	// The rows' main buttons (the pressed-or-not one, not the icon buttons
	// beside it), in order: what Up, Down, Home and End move between.
	function rowButtons(list: HTMLElement): HTMLElement[] {
		return [...list.querySelectorAll<HTMLElement>(':scope > li > button[aria-pressed]')];
	}

	// The Dashboard reorders its notes before it saves, so after a tick the row
	// is in its place. Moving the element drops its focus: put it back, and
	// say where the note is now.
	async function move(list: HTMLElement, id: string, to: number) {
		onmove(id, to);
		await tick();
		const at = rows.findIndex((note) => note.id === id);
		rowButtons(list)[at]?.focus();
		said = `Moved to ${at + 1} of ${rows.length}`;
	}

	// L-01: only on a row's main button, so its other buttons keep their keys.
	function onkeydown(event: KeyboardEvent) {
		const buttons = rowButtons(event.currentTarget as HTMLElement);
		const at = buttons.indexOf(event.target as HTMLElement);
		if (at === -1 || event.ctrlKey || event.shiftKey || event.metaKey) return;
		// L-02: Alt+Up and Alt+Down, the keys that move a line in a note.
		if (event.altKey) {
			if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
			event.preventDefault();
			if (!reorderable) {
				said = 'Sort by Your order to move notes.';
				return;
			}
			const to = at + (event.key === 'ArrowUp' ? -1 : 1);
			if (to < 0 || to >= rows.length) return;
			void move(event.currentTarget as HTMLElement, rows[at].id, to);
			return;
		}
		const next = { ArrowUp: at - 1, ArrowDown: at + 1, Home: 0, End: buttons.length - 1 }[
			event.key
		];
		if (next === undefined) return;
		event.preventDefault();
		buttons[Math.max(0, Math.min(buttons.length - 1, next))].focus();
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<ul
	class="scrollbar-app min-h-0 flex-1 overflow-auto"
	{onkeydown}
	{@attach dragRows((id, to) => onmove(id, to))}>
	{#each rows as note (note.id)}
		<NoteRow
			{note}
			{compact}
			{now}
			{inTrash}
			grip={reorderable && !inTrash}
			selected={note.id === selectedId}
			onselect={() => onselect(note)}
			onshow={() => onshow(note)}
			onvisible={() => onvisible(note)}
			onlayer={() => onlayer(note)}
			ontrash={() => ontrash(note)}
			onrestore={() => onrestore(note)}
			ondelete={() => ondelete(note)} />
	{/each}
</ul>
<p role="status" class="sr-only">{said}</p>
