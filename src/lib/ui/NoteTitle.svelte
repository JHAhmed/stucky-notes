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
		class?: ClassValue;
	};

	let { title, editing = $bindable(false), onrename, ondone, class: className }: Props = $props();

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
</script>

<!-- DESIGN.md note-title: Parkinsans 12px/500 in note ink, one line, centred
     in the header. Editing, it's a field of the same size on a chip of 8% ink
     with a hairline edge of 25%, like a header button's hover; the owner
     dropped the marigold ring, which shouted on the paper (O-01). -->
{#if editing}
	<input
		{@attach selectAll}
		value={title}
		aria-label="Title"
		maxlength={60}
		spellcheck="false"
		autocomplete="off"
		class={[
			'h-4 w-full min-w-0 rounded-xs bg-note-ink/8 px-1 text-center type-note-title text-note-ink inset-ring inset-ring-note-ink/25 outline-hidden',
			className
		]}
		{onkeydown}
		onblur={(event) => finish(event.currentTarget, true)} />
{:else if title}
	<!-- A double-click renames; the header does the same on its free space. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<span
		{title}
		class={['cursor-default truncate type-note-title text-note-ink select-none', className]}
		ondblclick={() => (editing = true)}>
		{title}
	</span>
{/if}
