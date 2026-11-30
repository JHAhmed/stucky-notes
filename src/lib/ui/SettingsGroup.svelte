<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		label,
		element = $bindable(),
		children
	}: { label: string; element?: HTMLElement; children: Snippet } = $props();
</script>

<!-- DESIGN.md settings-group: a sentence-case label above a card of rows
     divided by hairlines. -->
<section bind:this={element} class="flex flex-col gap-2">
	<h2 class="px-1 type-label text-ink-muted">{label}</h2>
	<div class="flex flex-col divide-y divide-hairline rounded-lg bg-surface shadow-card">
		{@render children()}
	</div>
</section>
