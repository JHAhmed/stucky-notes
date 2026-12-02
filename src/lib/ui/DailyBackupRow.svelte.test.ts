import { expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import '../../routes/layout.css';
import { NO_DAILY, type DailyStatus } from '../daily-backup';
import DailyBackupRow from './DailyBackupRow.svelte';

const show = (status: DailyStatus) =>
	render(DailyBackupRow, { status, busy: false, onchoose: vi.fn(), onstop: vi.fn() });

it('offers only a folder while it is off', async () => {
	await show(NO_DAILY);
	await expect.element(page.getByRole('button', { name: 'Choose folder…' })).toBeVisible();
	expect(page.getByRole('button', { name: 'Turn off' }).elements()).toHaveLength(0);
});

it('says where it goes and when the last one was', async () => {
	const last = new Date(2026, 11, 2, 9, 5).getTime();
	await show({ folder: 'D:\\Backups', last, problem: null });
	await expect.element(page.getByText('D:\\Backups')).toBeVisible();
	await expect.element(page.getByText(/^Last backup .*2026/)).toBeVisible();
	await expect.element(page.getByRole('button', { name: 'Show folder' })).toBeVisible();
	await expect.element(page.getByRole('button', { name: 'Turn off' })).toBeVisible();
});

it('says what went wrong, and that it keeps trying', async () => {
	await show({ folder: 'E:\\', last: null, problem: "That folder isn't there any more." });
	await expect
		.element(page.getByText("That folder isn't there any more. Trying again every hour."))
		.toBeVisible();
	await expect.element(page.getByText('No backup yet')).toBeVisible();
});
