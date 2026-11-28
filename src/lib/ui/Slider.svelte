<script lang="ts">
	type Props = {
		value: number;
		min: number;
		max: number;
		step: number;
		label: string;
		/** Fires once you let go (or per arrow key), not on every step of a drag. */
		onchange: (value: number) => void;
	};

	let { value, min, max, step, label, onchange }: Props = $props();

	// Follows the prop, and moves with the thumb while you drag.
	let current = $derived(value);
	const fill = $derived(`${((current - min) / (max - min)) * 100}%`);
</script>

<!-- A native range input, so the keyboard and screen readers work as usual.
     DESIGN.md slider: a 4px sunken track filled in marigold up to the thumb,
     and a white raised 16px thumb. -->
<div class="flex items-center gap-3">
	<input
		type="range"
		aria-label={label}
		{min}
		{max}
		{step}
		value={current}
		style:--fill={fill}
		class="h-1 w-36 cursor-pointer appearance-none rounded-full"
		oninput={(event) => (current = event.currentTarget.valueAsNumber)}
		onchange={(event) => onchange(event.currentTarget.valueAsNumber)} />
	<span class="w-9 text-right type-caption text-ink-subtle tabular-nums">{current}%</span>
</div>

<style>
	input {
		background: linear-gradient(
			to right,
			var(--accent) var(--fill),
			var(--surface-sunken) var(--fill)
		);
		box-shadow:
			var(--elev-sunken),
			0 0 0 1px var(--hairline);
	}

	input::-webkit-slider-thumb {
		appearance: none;
		width: 16px;
		height: 16px;
		border: 1px solid var(--hairline-strong);
		border-radius: 9999px;
		background: #fff;
		box-shadow: var(--elev-raised);
	}
</style>
