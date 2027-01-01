<script lang="ts">
	import { tick } from 'svelte';
	import type { SyncStatus } from '#lib/types/schedule.ts';

	interface Props {
		headline: string;
		formattedDate: string;
		totalCount: number;
		completedCount: number;
		progressPercent: number;
		syncStatus: SyncStatus;
		isCopied?: boolean;
		isShareCopied?: boolean;
		onCopyWhatsApp: () => void;
		onShare: () => void;
		onUpdateHeadline: (nextHeadline: string) => Promise<boolean> | boolean;
		onRetrySync: () => void;
		onRequestClearAll: () => void;
	}

	let {
		headline,
		formattedDate,
		totalCount,
		completedCount,
		progressPercent,
		syncStatus,
		isCopied = false,
		isShareCopied = false,
		onCopyWhatsApp,
		onShare,
		onUpdateHeadline,
		onRetrySync,
		onRequestClearAll
	}: Props = $props();

	let isEditingHeadline = $state(false);
	let draftHeadline = $state('');
	let isSavingHeadline = $state(false);
	let headlineInputEl = $state<HTMLInputElement | null>(null);

	async function startEditHeadline() {
		draftHeadline = headline;
		isEditingHeadline = true;
		await tick();
		headlineInputEl?.focus();
		headlineInputEl?.select();
	}

	function cancelEditHeadline() {
		isEditingHeadline = false;
		draftHeadline = '';
	}

	async function submitHeadline(event: SubmitEvent) {
		event.preventDefault();
		const trimmed = draftHeadline.trim();
		if (!trimmed) {
			headlineInputEl?.focus();
			return;
		}
		isSavingHeadline = true;
		const ok = await onUpdateHeadline(trimmed);
		isSavingHeadline = false;
		if (ok) {
			isEditingHeadline = false;
		}
	}
</script>

<section class="neo-border neo-shadow rounded-xl bg-white p-3.5 sm:rounded-2xl sm:p-4">
	<!-- Baris 1a: Headline Full Width + Tombol Edit -->
	{#if isEditingHeadline}
		<form onsubmit={submitHeadline} class="flex flex-col gap-2 sm:flex-row sm:items-center">
			<input
				bind:this={headlineInputEl}
				type="text"
				maxlength="120"
				bind:value={draftHeadline}
				placeholder="Contoh: Liburan ke Bandung"
				aria-label="Judul jadwal"
				class="neo-input h-10 w-full flex-1 rounded-lg bg-white px-3 font-sans text-base font-semibold text-ink placeholder:text-slate-500 sm:text-[15px]"
			/>
			<div class="flex shrink-0 items-center justify-end gap-2">
				<button
					type="button"
					onclick={cancelEditHeadline}
					class="neo-btn-sm h-9 cursor-pointer rounded-lg bg-white px-3 font-display text-xs font-bold leading-none text-ink hover:bg-slate-100 sm:h-10 sm:text-[13px]"
				>
					Batal
				</button>
				<button
					type="submit"
					disabled={isSavingHeadline || !draftHeadline.trim()}
					class="neo-btn-sm h-9 cursor-pointer rounded-lg bg-navy px-4 font-display text-xs font-bold leading-none text-white hover:bg-navy-light sm:h-10 sm:text-[13px]"
				>
					{isSavingHeadline ? 'Nyimpen...' : 'Simpan'}
				</button>
			</div>
		</form>
	{:else}
		<div class="flex items-start justify-between gap-2.5">
			<h1 class="min-w-0 flex-1 break-words font-display text-lg font-bold leading-snug tracking-tight text-ink sm:text-xl">
				{headline || formattedDate}
			</h1>
			<button
				type="button"
				onclick={startEditHeadline}
				aria-label={headline ? 'Edit judul jadwal' : 'Tambah judul jadwal'}
				title={headline ? 'Edit judul jadwal' : 'Tambah judul jadwal'}
				class="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border-[1.5px] border-ink bg-cream text-ink transition-colors hover:bg-butter"
			>
				<svg
					class="h-3.5 w-3.5 stroke-[2.3]"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d="M12 20h9" />
					<path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
				</svg>
			</button>
		</div>
	{/if}

	<!-- Baris 1b: Tanggal, Progres & Status Sinkronisasi -->
	<div class="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
		<p class="text-xs font-semibold leading-snug tabular-nums text-slate-600 sm:text-[13px]">
			{#if headline}
				{formattedDate} · {completedCount} dari {totalCount} udah beres
			{:else}
				{completedCount} dari {totalCount} udah beres
			{/if}
		</p>

		{#if syncStatus === 'saving'}
			<span
				role="status"
				aria-live="polite"
				class="neo-border inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg bg-butter px-2 font-display text-xs font-bold leading-none text-ink"
			>
				<span class="h-1.5 w-1.5 animate-pulse rounded-full bg-ink" aria-hidden="true"></span>
				<span>Lagi nyimpen...</span>
			</span>
		{:else if syncStatus === 'error'}
			<button
				type="button"
				onclick={onRetrySync}
				class="neo-btn-sm inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-butter px-2.5 font-display text-xs font-bold leading-none text-ink hover:bg-yellow-300"
			>
				<svg
					class="h-3 w-3 stroke-[2.6]"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<polyline points="23 4 23 10 17 10" />
					<path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
				</svg>
				<span>Simpen Ulang</span>
			</button>
		{:else if syncStatus === 'saved'}
			<span
				role="status"
				aria-live="polite"
				class="neo-border inline-flex h-7 shrink-0 items-center gap-1 rounded-lg bg-mintpop px-2 font-display text-xs font-bold leading-none text-ink"
			>
				<svg
					class="h-3 w-3 stroke-[3]"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<polyline points="20 6 9 17 4 12" />
				</svg>
				<span>Tersimpen</span>
			</span>
		{/if}
	</div>

	<!-- Baris 2: Batang Progres -->
	<div
		class="mt-2.5 h-2.5 w-full overflow-hidden rounded-full border-[1.5px] border-ink bg-cream p-[1px]"
		role="progressbar"
		aria-valuenow={progressPercent}
		aria-valuemin={0}
		aria-valuemax={100}
		aria-label="Progres aktivitas"
	>
		<div
			class="h-full rounded-full bg-mintpop transition-all duration-300"
			style:width="{progressPercent}%"
		></div>
	</div>

	<!-- Baris 3: Tombol Aksi Terpadu (Lega di Mobile & Desktop) -->
	<div class="mt-3 flex items-center gap-2">
		<button
			type="button"
			onclick={onShare}
			class="neo-btn-sm inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 font-display text-xs font-bold leading-none text-ink transition-colors sm:flex-none sm:px-3.5 sm:text-[13px] {isShareCopied
				? 'bg-mintpop hover:bg-green-300'
				: 'bg-butter hover:bg-yellow-300'}"
		>
			{#if isShareCopied}
				<svg
					class="h-3.5 w-3.5 shrink-0 stroke-[3]"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<polyline points="20 6 9 17 4 12" />
				</svg>
				<span class="sm:hidden">Disalin</span>
				<span class="hidden sm:inline">Link Disalin</span>
			{:else}
				<svg
					class="h-3.5 w-3.5 shrink-0 stroke-[2.4]"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<circle cx="18" cy="5" r="3" />
					<circle cx="6" cy="12" r="3" />
					<circle cx="18" cy="19" r="3" />
					<line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
					<line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
				</svg>
				<span>Share</span>
			{/if}
		</button>

		<button
			type="button"
			onclick={onCopyWhatsApp}
			class="neo-btn-sm inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 font-display text-xs font-bold leading-none text-ink transition-colors sm:flex-none sm:px-3.5 sm:text-[13px] {isCopied
				? 'bg-mintpop hover:bg-green-300'
				: 'bg-skypop hover:bg-sky-300'}"
		>
			{#if isCopied}
				<svg
					class="h-3.5 w-3.5 shrink-0 stroke-[3]"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<polyline points="20 6 9 17 4 12" />
				</svg>
				<span class="sm:hidden">Disalin</span>
				<span class="hidden sm:inline">Udah Disalin</span>
			{:else}
				<svg
					class="h-3.5 w-3.5 shrink-0 stroke-[2.4]"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
					<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
				</svg>
				<span class="sm:hidden">Salin WA</span>
				<span class="hidden sm:inline">Salin ke WA</span>
			{/if}
		</button>

		<button
			type="button"
			onclick={onRequestClearAll}
			class="neo-btn-sm inline-flex h-9 shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg bg-coralpop px-2.5 font-display text-xs font-bold leading-none text-ink hover:bg-red-300 sm:hidden"
		>
			Hapus
		</button>
	</div>
</section>
