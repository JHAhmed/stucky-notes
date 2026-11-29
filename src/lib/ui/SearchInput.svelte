<script lang="ts">
	import Kbd from './Kbd.svelte';
	import SearchIcon from '~icons/mage/search';

	type Props = { value: string; input?: HTMLInputElement };

	let { value = $bindable(), input = $bindable() }: Props = $props();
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
		class="min-w-0 flex-1 bg-transparent type-body text-ink outline-none placeholder:text-ink-subtle" />
	{#if value === ''}<span class="shrink-0 @max-[520px]:hidden">
			<Kbd keys={['Ctrl', 'F']} />
		</span>{/if}
</label>
