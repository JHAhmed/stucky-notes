<script lang="ts">
	import IconButton from './IconButton.svelte';
	import Kbd from './Kbd.svelte';
	import MultiplyIcon from '~icons/mage/multiply';
	import SearchIcon from '~icons/mage/search';

	type Props = { value: string; input?: HTMLInputElement };

	let { value = $bindable(), input = $bindable() }: Props = $props();

	// The first Escape only clears the search; the Dashboard's own Escape
	// (closing the pane) waits for the next one (D-39).
	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || value === '') return;
		event.preventDefault();
		event.stopPropagation();
		value = '';
	}

	function clear() {
		value = '';
		input?.focus();
	}
</script>

<!-- DESIGN.md search: it gives up width before anything else in the header.
     In a card under 520px it folds to its icon, and opens while it's focused or
     holds a search (the card is the @container). -->
<label
	class={[
		'flex h-8 max-w-56 min-w-32 flex-1 items-center gap-2 overflow-hidden rounded-md border border-hairline bg-surface-sunken px-2.5 shadow-sunken transition-[max-width,min-width] duration-150 ease-out focus-within:outline-1 focus-within:outline-offset-0 focus-within:outline-accent-edge',
		value === '' &&
			// Folded: as wide as it is tall, the 16px icon centred inside the 1px border.
			'@max-[520px]:max-w-8 @max-[520px]:min-w-8 @max-[520px]:gap-0 @max-[520px]:px-[calc((--spacing(8)-18px)/2)]',
		value === '' &&
			'@max-[520px]:focus-within:max-w-56 @max-[520px]:focus-within:min-w-24 @max-[520px]:focus-within:gap-2 @max-[520px]:focus-within:px-2.5'
	]}>
	<SearchIcon class="size-4 shrink-0 text-ink-subtle" />
	<input
		bind:this={input}
		bind:value
		type="search"
		aria-label="Search notes"
		placeholder="Search"
		{onkeydown}
		class="min-w-0 flex-1 bg-transparent type-body text-ink outline-none placeholder:text-ink-subtle" />
	{#if value === ''}<span class="shrink-0 @max-[520px]:hidden">
			<Kbd keys={['Ctrl', 'F']} />
		</span>
	{:else}
		<!-- DESIGN.md: only MageIcons, so not the browser's own × (D-46). -->
		<IconButton label="Clear search" class="-mr-1.5 h-6 w-6 shrink-0" onclick={clear}>
			<MultiplyIcon class="size-3.5" />
		</IconButton>
	{/if}
</label>

<style>
	input::-webkit-search-cancel-button {
		appearance: none;
		display: none;
	}
</style>
