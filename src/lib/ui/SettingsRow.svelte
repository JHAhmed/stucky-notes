<script lang="ts">
	import type { Component, Snippet } from 'svelte';

	type Props = {
		icon: Component;
		name: string;
		description?: string;
		/** A line under the description: a result, or an error. */
		message?: Snippet;
		children: Snippet;
	};

	let { icon: Icon, name, description, message, children }: Props = $props();
</script>

<!-- DESIGN.md settings-row: 20px icon, the name, an optional one-line
     description, and the control on the right. Narrow windows put the
     control under the text. -->
<div class="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
	<Icon class="size-4.5 shrink-0 text-ink-muted" />
	<div class="mt-0.5 flex min-w-48 flex-1 flex-col gap-0.5">
		<span class="type-body-strong">{name}</span>
		{#if description}<span class="type-caption text-ink-subtle">{description}</span>{/if}
		{#if message}{@render message()}{/if}
	</div>
	<div class="flex shrink-0 items-center gap-2">{@render children()}</div>
</div>
