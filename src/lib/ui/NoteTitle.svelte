<script lang="ts">
	import type { ClassValue } from 'svelte/elements';

	type Props = {
		title: string;
		/** True while the text field shows. More actions' "Add title" sets it. */
		editing?: boolean;
		/** The new title, trimmed; '' removes it. Only called when it changed. */
		onrename: (title: string) => void;
		/** Enter or Escape: the page puts focus back in the text. Not after a
		 *  click away, which already put focus where you clicked. */
		ondone: () => void;
		/** A note window: a single press drags the window. The title isn't part
		 *  of Tauri's drag region, so it can tell a double press apart. */
		ondrag?: () => void;
		class?: ClassValue;
	};

	let {
		title,
		editing = $bindable(false),
		onrename,
		ondone,
		ondrag,
		class: className
	}: Props = $props();

	// The field opens with the whole title selected, ready to type over.
	function selectAll(input: HTMLInputElement) {
		input.focus();
		input.select();
	}

	// Enter and Escape finish first; the blur that follows them does nothing.
	function finish(input: HTMLInputElement, save: boolean) {
		if (!editing) return;
		const value = input.value.trim();
		editing = false;
		if (save && value !== title) onrename(value);
	}

	function onkeydown(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		if (event.key !== 'Enter' && event.key !== 'Escape') return;
		// Escape mustn't also reach the header's own Escape handling.
		event.preventDefault();
		event.stopPropagation();
		finish(event.currentTarget, event.key === 'Enter');
		ondone();
	}

	function onmousedown(event: MouseEvent) {
		if (!ondrag || event.button !== 0) return;
		if (event.detail === 2) editing = true;
		else ondrag();
	}
</script>

<!-- DESIGN.md note-title: Parkinsans 12px/500 in note ink, one line, centred
     in the header. Editing, it's a field of the same size on a chip of 8% ink,
     like a header button's hover (O-01). -->
{#if editing}
	<input
		{@attach selectAll}
		value={title}
		aria-label="Title"
		maxlength={60}
		spellcheck="false"
		autocomplete="off"
		class={[
			'h-5 w-full min-w-0 rounded-xs bg-note-ink/8 px-1 text-center type-note-title text-note-ink outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring focus-visible:outline-solid',
			className
		]}
		{onkeydown}
		onblur={(event) => finish(event.currentTarget, true)} />
{:else if title}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<span
		data-tauri-drag-region="false"
		{title}
		class={['cursor-default truncate type-note-title text-note-ink select-none', className]}
		{onmousedown}
		ondblclick={ondrag ? undefined : () => (editing = true)}>
		{title}
	</span>
{/if}
