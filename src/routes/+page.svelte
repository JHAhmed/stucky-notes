<script lang="ts">
	import { dev } from '$app/env';
	import { resolve } from '$app/paths';
</script>

<main class="grid min-h-screen place-content-center gap-3 text-center">
	<span class="type-wordmark-md">Stucky</span>
	{#if dev}
		<nav class="flex justify-center gap-4 type-body">
			<a class="text-accent-ink underline underline-offset-2" href={resolve('/dev/design')}>
				Design tokens
			</a>
			<a class="text-accent-ink underline underline-offset-2" href={resolve('/dev/storage')}>
				Storage
			</a>
		</nav>
	{/if}
</main>
