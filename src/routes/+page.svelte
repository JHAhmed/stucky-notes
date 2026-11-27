<script lang="ts">
	import { dev } from '$app/env';
	import { resolve } from '$app/paths';
</script>

<main class="grid min-h-screen place-content-center gap-3 text-center">
	<span class="type-wordmark-md">Stucky</span>
	{#if dev}
		<a class="type-body text-accent-ink underline underline-offset-2" href={resolve('/dev/design')}>
			Design tokens
		</a>
	{/if}
</main>
