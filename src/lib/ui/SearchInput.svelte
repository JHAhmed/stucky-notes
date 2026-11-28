<script lang="ts">
	import Kbd from './Kbd.svelte';
	import SearchIcon from '~icons/mage/search';

	type Props = { value: string; input?: HTMLInputElement };

	let { value = $bindable(), input = $bindable() }: Props = $props();
</script>

<label
	class="flex h-8 w-56 items-center gap-2 rounded-md border border-hairline bg-surface-sunken px-2.5 shadow-sunken focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus-ring">
	<SearchIcon class="size-4 shrink-0 text-ink-subtle" />
	<input
		bind:this={input}
		bind:value
		type="search"
		aria-label="Search notes"
		placeholder="Search"
		class="min-w-0 flex-1 bg-transparent type-body text-ink outline-none placeholder:text-ink-subtle" />
	{#if value === ''}<Kbd keys={['Ctrl', 'F']} />{/if}
</label>
