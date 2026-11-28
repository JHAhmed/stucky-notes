<script lang="ts" generics="T extends string">
	type Props = { label: string; options: { value: T; label: string }[]; value: T };

	let { label, options, value = $bindable() }: Props = $props();
</script>

<!-- DESIGN.md segmented: a sunken track with the selected option raised. -->
<div
	role="radiogroup"
	aria-label={label}
	class="flex gap-0.5 rounded-md border border-hairline bg-surface-sunken p-0.5 shadow-sunken">
	{#each options as option (option.value)}
		<button
			type="button"
			role="radio"
			aria-checked={value === option.value}
			class={[
				'h-6 rounded-sm border px-2.5 type-button transition duration-120 ease-out',
				value === option.value
					? 'border-hairline-strong bg-linear-to-b from-raised-top to-raised-bottom text-ink shadow-raised'
					: 'border-transparent text-ink-muted hover:text-ink'
			]}
			onclick={() => (value = option.value)}>
			{option.label}
		</button>
	{/each}
</div>
