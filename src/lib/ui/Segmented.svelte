<script lang="ts" generics="T extends string">
	type Props = { label: string; options: { value: T; label: string }[]; value: T };

	let { label, options, value = $bindable() }: Props = $props();

	let group: HTMLDivElement | undefined = $state();
	// One tab stop: the checked option, or the first if none is (D-33).
	const stop = $derived(
		Math.max(
			0,
			options.findIndex((option) => option.value === value)
		)
	);

	const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };

	// A radio group's keys: the arrows move and select, wrapping at the ends;
	// Home and End jump. Left and Right follow the reading direction.
	function onkeydown(event: KeyboardEvent) {
		const count = options.length;
		let next: number;
		if (event.key === 'Home') next = 0;
		else if (event.key === 'End') next = count - 1;
		else if (event.key in STEPS) {
			const rtl = group !== undefined && getComputedStyle(group).direction === 'rtl';
			const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
			const step = STEPS[event.key] * (rtl && horizontal ? -1 : 1);
			next = (stop + step + count) % count;
		} else return;
		event.preventDefault();
		value = options[next].value;
		group?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
	}
</script>

<!-- DESIGN.md segmented: a sunken track with the selected option raised. -->
<div
	bind:this={group}
	role="radiogroup"
	aria-label={label}
	tabindex="-1"
	{onkeydown}
	class="flex gap-0.5 rounded-md border border-hairline bg-surface-sunken p-0.5 shadow-sunken outline-none">
	{#each options as option, i (option.value)}
		<button
			type="button"
			role="radio"
			aria-checked={value === option.value}
			tabindex={i === stop ? 0 : -1}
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
