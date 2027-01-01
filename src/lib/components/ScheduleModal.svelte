<script lang="ts">
	import { tick } from 'svelte';
	import ScheduleOptionsModal from '#lib/components/ScheduleOptionsModal.svelte';
	import { getTodayIsoDate } from '#lib/stores/schedule.svelte.ts';
	import type { ScheduleFormInput, ScheduleItem, ScheduleOption } from '#lib/types/schedule.ts';
	import { lockBodyScroll } from '#lib/utils/scroll-lock.ts';

	interface Props {
		open: boolean;
		editingItem: ScheduleItem | null;
		requireDate: boolean;
		savedDates: Set<string>;
		defaultStartTime: string;
		onClose: () => void;
		onSubmit: (input: ScheduleFormInput, editingId: string | null) => Promise<boolean> | boolean;
	}

	let {
		open,
		editingItem,
		requireDate,
		savedDates,
		defaultStartTime,
		onClose,
		onSubmit
	}: Props = $props();

	const QUICK_TIMES = ['08:00', '10:00', '13:30', '16:00'];

	let scheduleDate = $state(getTodayIsoDate());
	let scheduleHeadline = $state('');
	let title = $state('');
	let startTime = $state('08:00');
	let description = $state('');
	let helperText = $state('');
	let options = $state<ScheduleOption[]>([]);
	let isOptionsModalOpen = $state(false);
	let errorDate = $state('');
	let errorHeadline = $state('');
	let errorTitle = $state('');
	let errorTime = $state('');
	let isSubmitting = $state(false);
	let headlineInputEl = $state<HTMLInputElement | null>(null);
	let titleInputEl = $state<HTMLInputElement | null>(null);
	let descriptionTextareaEl = $state<HTMLTextAreaElement | null>(null);

	function autoResizeTextarea(el: HTMLTextAreaElement | null = descriptionTextareaEl) {
		if (!el) return;
		el.style.height = 'auto';
		el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
	}

	let dateAlreadySaved = $derived(requireDate && Boolean(scheduleDate) && savedDates.has(scheduleDate));
	let requireHeadline = $derived(requireDate && !dateAlreadySaved);

	$effect(() => {
		if (!open) return;
		return lockBodyScroll();
	});

	$effect(() => {
		if (open) {
			if (editingItem) {
				scheduleDate = editingItem.schedule_date;
				scheduleHeadline = '';
				title = editingItem.title;
				startTime = editingItem.start_time;
				description = editingItem.description;
				helperText = editingItem.helper_text;
				options = (editingItem.options ?? []).map((opt) => ({ ...opt }));
			} else {
				scheduleDate = getTodayIsoDate();
				scheduleHeadline = '';
				title = '';
				startTime = defaultStartTime;
				description = '';
				helperText = '';
				options = [];
			}
			isOptionsModalOpen = false;
			errorDate = '';
			errorHeadline = '';
			errorTitle = '';
			errorTime = '';
			isSubmitting = false;

			void tick().then(() => autoResizeTextarea());
		}
	});

	function handleKeydown(event: KeyboardEvent) {
		if (open && !isOptionsModalOpen && event.key === 'Escape') {
			event.preventDefault();
			onClose();
		}
	}

	async function handleFormSubmit(event: SubmitEvent) {
		event.preventDefault();
		errorDate = '';
		errorHeadline = '';
		errorTitle = '';
		errorTime = '';

		const trimmedDate = scheduleDate.trim();
		const trimmedHeadline = scheduleHeadline.trim();
		const trimmedTitle = title.trim();
		const trimmedTime = startTime.trim();

		if (requireDate && !trimmedDate) {
			errorDate = 'Pilih tanggalnya dulu ya.';
		}
		if (requireHeadline && !trimmedHeadline) {
			errorHeadline = 'Judul jadwalnya wajib diisi biar bisa jadi link.';
		}
		if (!trimmedTitle) {
			errorTitle = 'Nama aktivitasnya belum diisi nih.';
		}
		if (!trimmedTime) {
			errorTime = 'Pilih jamnya dulu ya.';
		}
		if (errorDate || errorHeadline || errorTitle || errorTime) {
			if (errorHeadline && !errorDate) headlineInputEl?.focus();
			else if (errorTitle && !errorDate) titleInputEl?.focus();
			return;
		}

		isSubmitting = true;
		const ok = await onSubmit(
			{
				schedule_date: requireDate ? trimmedDate : undefined,
				schedule_headline: requireDate && trimmedHeadline ? trimmedHeadline : undefined,
				title: trimmedTitle,
				start_time: trimmedTime,
				description: description.trim(),
				helper_text: helperText.trim(),
				options: options.map((opt) => ({ ...opt }))
			},
			editingItem?.id ?? null
		);
		isSubmitting = false;

		if (ok) {
			onClose();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
	<div class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
		<button
			type="button"
			aria-label="Tutup form aktivitas"
			onclick={onClose}
			class="fixed inset-0 cursor-default touch-none overscroll-none bg-ink/55 backdrop-blur-[2px]"
		></button>
		<div
			role="dialog"
			aria-modal="true"
			aria-labelledby="schedule-modal-title"
			tabindex="-1"
			class="neo-border neo-shadow-lg animate-pop-in relative z-10 flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white"
		>
			<!-- Header Modal -->
			<div
				class="flex shrink-0 items-center justify-between gap-3 border-b-2 border-ink bg-navy px-4 py-3 text-white sm:px-5 sm:py-3.5"
			>
				<h2 id="schedule-modal-title" class="font-display text-base font-bold leading-snug tracking-tight sm:text-lg">
					{#if editingItem}
						Edit Aktivitas
					{:else if requireDate}
						Bikin Jadwal & Aktivitas Pertama
					{:else}
						Bikin Aktivitas
					{/if}
				</h2>

				<button
					type="button"
					onclick={onClose}
					aria-label="Tutup"
					class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border-2 border-ink bg-coralpop font-display text-sm font-bold leading-none text-ink shadow-[2px_2px_0px_#0F172A] hover:bg-red-300"
				>
					✕
				</button>
			</div>

			<!-- Isi Form -->
			<form
				id="schedule-form"
				onsubmit={handleFormSubmit}
				class="flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 sm:space-y-4 sm:p-5"
				novalidate
			>
				{#if requireDate}
					<div>
						<label
							for="input-headline"
							class="mb-1 block font-display text-[13px] font-bold leading-snug text-ink sm:text-sm"
						>
							Judul Jadwal
							{#if requireHeadline}
								<span class="text-red-600">*</span>
							{:else}
								<span class="text-xs font-medium text-slate-600">(Opsional)</span>
							{/if}
						</label>
						<input
							bind:this={headlineInputEl}
							id="input-headline"
							type="text"
							maxlength="120"
							required={requireHeadline}
							bind:value={scheduleHeadline}
							oninput={() => (errorHeadline = '')}
							placeholder="Contoh: Liburan ke Bandung"
							class="neo-input w-full rounded-xl bg-white px-3 py-2.5 text-base font-semibold text-ink placeholder:text-slate-500"
						/>
						{#if errorHeadline}
							<p class="mt-1 text-xs font-bold text-red-600" role="alert">
								{errorHeadline}
							</p>
						{/if}
					</div>

					<div>
						<label for="input-date" class="mb-1 block font-display text-[13px] font-bold leading-snug text-ink sm:text-sm">
							Tanggal Jadwal <span class="text-red-600">*</span>
						</label>
						<input
							id="input-date"
							type="date"
							required
							bind:value={scheduleDate}
							oninput={() => (errorDate = '')}
							class="neo-input w-full rounded-xl bg-white px-3 py-2 font-display text-base font-bold tabular-nums text-ink sm:w-52"
						/>
						{#if dateAlreadySaved}
							<p class="mt-1 text-xs font-semibold leading-snug text-navy">
								Tanggal ini udah ada jadwalnya. Nanti aktivitasnya langsung masuk ke situ ya.
							</p>
						{/if}
						{#if errorDate}
							<p class="mt-1 text-xs font-bold text-red-600" role="alert">
								{errorDate}
							</p>
						{/if}
					</div>
				{/if}

				<div>
					<label for="input-title" class="mb-1 block font-display text-[13px] font-bold leading-snug text-ink sm:text-sm">
						Nama Aktivitas <span class="text-red-600">*</span>
					</label>
					<input
						bind:this={titleInputEl}
						id="input-title"
						type="text"
						maxlength="120"
						required
						bind:value={title}
						oninput={() => (errorTitle = '')}
						placeholder="Contoh: Berangkat pake ojol"
						class="neo-input w-full rounded-xl bg-white px-3 py-2.5 text-base font-semibold text-ink placeholder:text-slate-500"
					/>
					{#if errorTitle}
						<p class="mt-1 text-xs font-bold text-red-600" role="alert">
							{errorTitle}
						</p>
					{/if}
				</div>

				<div>
					<label for="input-time" class="mb-1 block font-display text-[13px] font-bold leading-snug text-ink sm:text-sm">
						Jam <span class="text-red-600">*</span>
					</label>
					<input
						id="input-time"
						type="time"
						required
						bind:value={startTime}
						oninput={() => (errorTime = '')}
						class="neo-input w-full rounded-xl bg-white px-3 py-2 font-display text-base font-bold tabular-nums text-ink sm:w-44"
					/>
				</div>

				<div>
					<label for="input-description" class="mb-1 block font-display text-[13px] font-bold leading-snug text-ink sm:text-sm">
						Keterangan <span class="text-xs font-medium text-slate-600">(Opsional)</span>
					</label>
					<textarea
						bind:this={descriptionTextareaEl}
						id="input-description"
						rows="2"
						maxlength="400"
						bind:value={description}
						oninput={(e) => autoResizeTextarea(e.currentTarget)}
						placeholder="Tulis bebas mau ngapain aja"
						class="neo-input max-h-[220px] min-h-[68px] w-full resize-none overflow-y-auto rounded-xl bg-white px-3 py-2 text-base font-medium leading-relaxed text-ink placeholder:text-slate-500"
					></textarea>
				</div>

				<div>
					<label for="input-helper" class="mb-1 block font-display text-[13px] font-bold leading-snug text-ink sm:text-sm">
						Pengingat <span class="text-xs font-medium text-slate-600">(Opsional)</span>
					</label>
					<input
						id="input-helper"
						type="text"
						maxlength="160"
						bind:value={helperText}
						placeholder="Contoh: Bawa charger, obat-obatan"
						class="neo-input w-full rounded-xl bg-white px-3 py-2 text-base font-medium text-ink placeholder:text-slate-500"
					/>
					<p class="mt-1 text-xs font-medium leading-snug text-slate-600">
						Muncul dibawah aktivitas biar gak lupa yaw.
					</p>
				</div>

				<!-- Daftar Pilihan (Opsional) -->
				<div class="rounded-xl border-[1.5px] border-dashed border-ink/70 bg-cream/70 p-3">
					<div class="flex items-center justify-between gap-2">
						<div class="min-w-0">
							<p class="font-display text-[13px] font-bold leading-snug text-ink sm:text-sm">
								Daftar Pilihan
								<span class="text-xs font-medium text-slate-600">(Opsional)</span>
							</p>
							<p class="text-xs font-medium leading-snug text-slate-600">
								Buat ngelist pilihan makanan, tempat, atau ide lainnya.
							</p>
						</div>
						<button
							type="button"
							onclick={() => (isOptionsModalOpen = true)}
							class="neo-btn-sm h-9 shrink-0 cursor-pointer rounded-lg bg-butter px-3 font-display text-[13px] font-bold leading-none tabular-nums text-ink hover:bg-yellow-300"
						>
							{options.length > 0 ? `Atur (${options.length})` : '+ Tambah'}
						</button>
					</div>

					{#if options.length > 0}
						<ol class="mt-2.5 space-y-1">
							{#each options.slice(0, 3) as opt, idx (opt.id)}
								<li
									class="flex items-center gap-1.5 rounded-lg border border-ink/80 px-2 py-1 text-xs font-semibold leading-snug text-ink {idx === 0
										? 'bg-butter'
										: idx === 1
											? 'bg-skypop/50'
											: 'bg-mintpop/50'}"
								>
									<span class="font-display text-xs font-bold tabular-nums text-navy">#{idx + 1}</span>
									<span class="min-w-0 flex-1 truncate">{opt.label}</span>
								</li>
							{/each}
							{#if options.length > 3}
								<li class="pl-1 text-xs font-semibold leading-snug tabular-nums text-slate-600">
									+{options.length - 3} pilihan lainnya
								</li>
							{/if}
						</ol>
					{/if}
				</div>
			</form>

			<!-- Footer Tombol -->
			<div
				class="flex shrink-0 items-center justify-end gap-2.5 border-t border-dashed border-slate-300 bg-white px-4 py-3 sm:px-5"
			>
				<button
					type="button"
					onclick={onClose}
					class="neo-btn-sm h-10 cursor-pointer rounded-xl bg-white px-4 font-display text-[13px] font-bold leading-none text-ink hover:bg-slate-100 sm:text-sm"
				>
					Gak Jadi
				</button>
				<button
					type="submit"
					form="schedule-form"
					disabled={isSubmitting}
					class="neo-btn h-10 flex-1 cursor-pointer rounded-xl bg-navy px-4 font-display text-[13px] font-bold leading-none text-white hover:bg-navy-light sm:flex-none sm:px-5 sm:text-sm"
				>
					{#if isSubmitting}
						Lagi nyimpen...
					{:else if editingItem}
						Simpen Perubahan
					{:else}
						Bikin
					{/if}
				</button>
			</div>
		</div>
	</div>

	<ScheduleOptionsModal
		open={isOptionsModalOpen}
		activityTitle={title.trim()}
		{options}
		onChange={(next) => (options = next)}
		onClose={() => (isOptionsModalOpen = false)}
	/>
{/if}
