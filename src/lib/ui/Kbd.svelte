<script lang="ts">
	import ArrowDownIcon from '~icons/mage/arrow-down';
	import ArrowUpIcon from '~icons/mage/arrow-up';

	// DESIGN.md kbd: one raised key per element, 4px apart. Never "Ctrl+Alt+N" as
	// text. 'Up' and 'Down' draw arrow icons, since DESIGN.md bans arrow glyphs.
	let { keys }: { keys: string[] } = $props();
	const arrows = { Up: ArrowUpIcon, Down: ArrowDownIcon } as const;
</script>

<span class="inline-flex gap-1">
	{#each keys as key, i (i)}
		<kbd
			aria-label={key in arrows ? key : undefined}
			class="inline-grid h-5 min-w-5 place-items-center rounded-xs border border-b-2 border-hairline-strong bg-linear-to-b from-raised-top to-raised-bottom px-1 type-kbd text-ink-subtle shadow-raised">
			{#if key === 'Up' || key === 'Down'}
				{@const Arrow = arrows[key]}
				<Arrow class="size-3" />
			{:else}
				{key}
			{/if}
		</kbd>
	{/each}
</span>
