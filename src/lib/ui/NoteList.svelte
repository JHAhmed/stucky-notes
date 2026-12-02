<script lang="ts">
	import type { Note } from '../notes';
	import NoteRow from './NoteRow.svelte';

	type Props = {
		rows: Note[];
		selectedId: string | null;
		inTrash: boolean;
		compact: boolean;
		now: number;
		onselect: (note: Note) => void;
		onshow: (note: Note) => void;
		onvisible: (note: Note) => void;
		onlayer: (note: Note) => void;
		ontrash: (note: Note) => void;
		onrestore: (note: Note) => void;
		ondelete: (note: Note) => void;
	};

	let {
		rows,
		selectedId,
		inTrash,
		compact,
		now,
		onselect,
		onshow,
		onvisible,
		onlayer,
		ontrash,
		onrestore,
		ondelete
	}: Props = $props();

	// The rows' main buttons (the pressed-or-not one, not the icon buttons
	// beside it), in order: what Up, Down, Home and End move between.
	function rowButtons(list: HTMLElement): HTMLElement[] {
		return [...list.querySelectorAll<HTMLElement>(':scope > li > button[aria-pressed]')];
	}

	// L-01: only on a row's main button, so its other buttons keep their keys.
	function onkeydown(event: KeyboardEvent) {
		const buttons = rowButtons(event.currentTarget as HTMLElement);
		const at = buttons.indexOf(event.target as HTMLElement);
		if (at === -1 || event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
		const next = { ArrowUp: at - 1, ArrowDown: at + 1, Home: 0, End: buttons.length - 1 }[
			event.key
		];
		if (next === undefined) return;
		event.preventDefault();
		buttons[Math.max(0, Math.min(buttons.length - 1, next))].focus();
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<ul class="scrollbar-app min-h-0 flex-1 overflow-auto" {onkeydown}>
	{#each rows as note (note.id)}
		<NoteRow
			{note}
			{compact}
			{now}
			{inTrash}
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
