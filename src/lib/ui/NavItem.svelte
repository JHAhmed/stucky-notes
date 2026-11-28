<script lang="ts">
	import type { Component } from 'svelte';

	type Props = {
		label: string;
		icon: Component;
		selected: boolean;
		count?: number;
		// In the rail only the icon shows; the label becomes the tooltip.
		collapsed: boolean;
		onclick: () => void;
	};

	let { label, icon: Icon, selected, count, collapsed, onclick }: Props = $props();
</script>

<button
	type="button"
	aria-current={selected ? 'page' : undefined}
	aria-label={collapsed ? label : undefined}
	title={collapsed ? label : undefined}
	class={[
		'flex h-9 items-center gap-2.5 rounded-md type-body transition duration-120 ease-out',
		// In the rail every item is a square, centred.
		collapsed ? 'w-9 justify-center self-center' : 'w-full px-2.5',
		selected ? 'bg-surface text-ink shadow-card' : 'text-ink-muted hover:bg-fill hover:text-ink'
	]}
	{onclick}>
	<Icon class="size-4 shrink-0" />
	{#if !collapsed}
		<span class="mt-0.5 flex-1 text-left">{label}</span>
		{#if count !== undefined}
			<span class="type-caption text-ink-subtle tabular-nums">{count}</span>
		{/if}
	{/if}
</button>
