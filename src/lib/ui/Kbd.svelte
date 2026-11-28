<script lang="ts">
	// DESIGN.md kbd: one raised key per element, 4px apart. Never "Ctrl+Alt+N" as text.
	let { keys }: { keys: string[] } = $props();
</script>

<span class="inline-flex gap-1">
	{#each keys as key (key)}
		<kbd
			class="inline-grid h-5 min-w-5 place-items-center rounded-xs border border-b-2 border-hairline-strong bg-linear-to-b from-raised-top to-raised-bottom px-1 type-kbd text-ink-subtle shadow-raised">
			{key}
		</kbd>
	{/each}
</span>
