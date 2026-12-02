<script lang="ts">
	import { revealItemInDir } from '@tauri-apps/plugin-opener';
	import type { DailyStatus } from '../daily-backup';
	import Button from './Button.svelte';
	import SettingsRow from './SettingsRow.svelte';
	import CalendarCheckIcon from '~icons/mage/calendar-check';

	type Props = {
		status: DailyStatus;
		/** Another backup button is at work. */
		busy: boolean;
		/** Why choosing or turning off didn't work. */
		error?: string;
		onchoose: () => void;
		onstop: () => void;
	};

	let { status, busy, error, onchoose, onstop }: Props = $props();

	// The date in full, so it stays true while Settings is left open.
	const last = $derived(
		status.last === null
			? 'No backup yet'
			: `Last backup ${new Date(status.last).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`
	);
</script>

<SettingsRow
	icon={CalendarCheckIcon}
	name="Daily backup"
	description="One backup a day in a folder you pick. The last 7 are kept.">
	{#snippet message()}
		{#if status.folder}
			{@const folder = status.folder}
			<span class="type-caption break-all text-ink-muted">{folder}</span>
			<span class="flex flex-wrap gap-x-2 type-caption text-ink-muted">
				<span>{last}</span>
				<button
					type="button"
					class="text-accent-ink underline underline-offset-2"
					onclick={() => void revealItemInDir(folder)}>
					Show folder
				</button>
			</span>
		{/if}
		{#if status.problem}
			<span class="type-caption text-danger">{status.problem} Trying again every hour.</span>
		{/if}
		{#if error}<span class="type-caption text-danger">{error}</span>{/if}
	{/snippet}
	{#if status.folder}
		<Button disabled={busy} onclick={onstop}>Turn off</Button>
	{/if}
	<!-- data-daily-backup: where the sidebar's notice takes you. -->
	<Button disabled={busy} data-daily-backup onclick={onchoose}>
		{status.folder ? 'Change…' : 'Choose folder…'}
	</Button>
</SettingsRow>
