<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { replaceState } from '$app/navigation';
	import AppFooter from '#lib/components/AppFooter.svelte';
	import AppHeader from '#lib/components/AppHeader.svelte';
	import BackgroundOrnament from '#lib/components/BackgroundOrnament.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import EasterEggModal from '#lib/components/EasterEggModal.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import SavedSchedulesDrawer from '#lib/components/SavedSchedulesDrawer.svelte';
	import ScheduleCard from '#lib/components/ScheduleCard.svelte';
	import ScheduleModal from '#lib/components/ScheduleModal.svelte';
	import ScheduleOptionsModal from '#lib/components/ScheduleOptionsModal.svelte';
	import ScheduleSkeleton from '#lib/components/ScheduleSkeleton.svelte';
	import TimelineToolbar from '#lib/components/TimelineToolbar.svelte';
	import ToastHost from '#lib/components/ToastHost.svelte';
	import { ScheduleStore } from '#lib/stores/schedule.svelte.ts';
	import type { ScheduleFormInput, ScheduleItem } from '#lib/types/schedule.ts';
	import { buildShareUrl } from '#lib/utils/slug.ts';
	import { DragReorderController } from '#lib/utils/drag-reorder.svelte.ts';
	import { copyTextToClipboard, formatScheduleForWhatsApp } from '#lib/utils/whatsapp.ts';

	interface Props {
		initialSlug?: string;
	}

	let { initialSlug }: Props = $props();

	const store = new ScheduleStore();

	let isDrawerOpen = $state(false);
	let isFormModalOpen = $state(false);
	let editingItem = $state<ScheduleItem | null>(null);
	let optionsModalItemId = $state<string | null>(null);
	let isClearConfirmOpen = $state(false);
	let isEasterEggOpen = $state(false);
	let isCopiedWa = $state(false);
	let isShareCopied = $state(false);
	let isOptionShareCopied = $state(false);
	let timelineEl = $state<HTMLDivElement | null>(null);
	let copyResetTimer: ReturnType<typeof setTimeout> | null = null;
	let shareResetTimer: ReturnType<typeof setTimeout> | null = null;
	let optionShareResetTimer: ReturnType<typeof setTimeout> | null = null;

	const timelineDrag = new DragReorderController({
		onCommit: (fromIndex, toIndex) => {
			store.moveTo(fromIndex, toIndex);
		}
	});

	let hasFloatingMobileCta = $derived(
		!store.isLoading && !store.notFoundSlug && store.totalCount > 0
	);
	let requireDateInModal = $derived(!editingItem && store.totalCount === 0);
	let optionsModalItem = $derived(
		optionsModalItemId ? (store.items.find((i) => i.id === optionsModalItemId) ?? null) : null
	);

	onMount(() => {
		const initialOptionId = new URLSearchParams(window.location.search).get('options');
		void store.init(initialSlug).then(() => {
			if (initialOptionId && store.items.some((item) => item.id === initialOptionId)) {
				optionsModalItemId = initialOptionId;
			}
		});

		const handleVisibilityChange = () => {
			if (document.visibilityState === 'hidden' && store.hasPendingSync()) {
				void store.flushPendingSync();
			} else if (
				document.visibilityState === 'visible' &&
				!isFormModalOpen &&
				!store.notFoundSlug
			) {
				void store.refreshActiveFromServer();
			}
		};

		const handleBeforeUnload = (event: BeforeUnloadEvent) => {
			if (store.hasPendingSync()) {
				void store.flushPendingSync();
				event.preventDefault();
			}
		};

		document.addEventListener('visibilitychange', handleVisibilityChange);
		window.addEventListener('beforeunload', handleBeforeUnload);

		return () => {
			document.removeEventListener('visibilitychange', handleVisibilityChange);
			window.removeEventListener('beforeunload', handleBeforeUnload);
			timelineDrag.destroy();
			if (copyResetTimer) clearTimeout(copyResetTimer);
			if (shareResetTimer) clearTimeout(shareResetTimer);
			if (optionShareResetTimer) clearTimeout(optionShareResetTimer);
		};
	});

	function openAddModal() {
		editingItem = null;
		isFormModalOpen = true;
	}

	function openEditModal(item: ScheduleItem) {
		editingItem = item;
		isFormModalOpen = true;
	}

	function closeFormModal() {
		isFormModalOpen = false;
		editingItem = null;
	}

	function openDrawer() {
		void store.refreshSavedList();
		isDrawerOpen = true;
	}

	async function handleSelectSchedule(date: string) {
		if (date === store.selectedDate) return;
		await store.openSavedSchedule(date);
		syncUrlWithSlug();
	}

	async function handleCreateNewSchedule() {
		await store.startNewSchedule();
		if (typeof window !== 'undefined' && window.location.pathname !== '/') {
			replaceState('/', {});
		}
	}

	function syncUrlWithSlug(optionsItemId?: string | null) {
		if (typeof window === 'undefined') return;
		const slug =
			store.scheduleSlug || (store.selectedDate ? `jadwal-${store.selectedDate}` : '');
		const path = slug ? `/${encodeURIComponent(slug)}` : '/';
		const nextUrl =
			optionsItemId && slug
				? `${path}?options=${encodeURIComponent(optionsItemId)}`
				: path;
		if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
			replaceState(nextUrl, {});
		}
	}

	function openOptionsModal(itemId: string) {
		optionsModalItemId = itemId;
		syncUrlWithSlug(itemId);
	}

	function closeOptionsModal() {
		optionsModalItemId = null;
		isOptionShareCopied = false;
		if (optionShareResetTimer) {
			clearTimeout(optionShareResetTimer);
			optionShareResetTimer = null;
		}
		syncUrlWithSlug(null);
	}

	async function handleShareOptions(itemId: string) {
		if (!store.selectedDate || store.items.length === 0) return;

		const slug = await store.ensureShareSlug();
		if (!slug) {
			store.showToast('Gagal bikin link daftar pilihan, coba lagi ya.', 'coral');
			return;
		}

		const shareUrl = buildShareUrl(window.location.origin, slug, itemId);
		const ok = await copyTextToClipboard(shareUrl);

		if (ok) {
			isOptionShareCopied = true;
			if (optionShareResetTimer) clearTimeout(optionShareResetTimer);
			optionShareResetTimer = setTimeout(() => {
				isOptionShareCopied = false;
				optionShareResetTimer = null;
			}, 2000);
			store.showToast('Link daftar pilihan udah disalin, tinggal dishare yaa!', 'mint');
		} else {
			store.showToast('Gagal nyalin link daftar pilihan, coba lagi ya.', 'coral');
		}
	}

	async function handleUpdateHeadline(nextHeadline: string): Promise<boolean> {
		const ok = await store.updateHeadline(nextHeadline);
		if (ok) {
			syncUrlWithSlug();
			store.showToast('Judul jadwal udah diperbarui!', 'mint');
		}
		return ok;
	}

	async function handleModalSubmit(
		input: ScheduleFormInput,
		editingId: string | null
	): Promise<boolean> {
		if (editingId) {
			return store.update(editingId, input);
		}

		const ok = await store.add(input);
		if (ok) {
			syncUrlWithSlug();
			if (store.lastAddedId) {
				const targetId = store.lastAddedId;
				await tick();
				const addedEl = document.querySelector(`[data-item-id="${targetId}"]`);
				addedEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
			}
		}
		return ok;
	}

	async function handleConfirmClearAll() {
		isClearConfirmOpen = false;
		await store.clearCurrentSchedule();
		if (typeof window !== 'undefined' && window.location.pathname !== '/') {
			replaceState('/', {});
		}
	}

	async function handleShareLink() {
		if (!store.selectedDate || store.items.length === 0) return;

		const slug = await store.ensureShareSlug();
		if (!slug) {
			store.showToast('Gagal bikin link jadwal, coba lagi ya.', 'coral');
			return;
		}

		const shareUrl = buildShareUrl(window.location.origin, slug);

		const ok = await copyTextToClipboard(shareUrl);
		if (ok) {
			isShareCopied = true;
			if (shareResetTimer) clearTimeout(shareResetTimer);
			shareResetTimer = setTimeout(() => {
				isShareCopied = false;
				shareResetTimer = null;
			}, 2000);
			store.showToast('Oke udah, tinggal dishare aja yaa', 'mint');
		} else {
			store.showToast('Gagal nyalin link jadwal, coba lagi ya.', 'coral');
		}
	}

	function handleTimelineDragStart(event: PointerEvent, index: number) {
		if (!timelineEl) return;
		const rows = Array.from(timelineEl.querySelectorAll('[data-item-id]')) as HTMLElement[];
		timelineDrag.start(event, index, rows, null);
	}

	async function handleCopyWhatsApp() {
		if (!store.selectedDate || store.items.length === 0) return;

		const shareUrl = store.scheduleSlug
			? buildShareUrl(window.location.origin, store.scheduleSlug)
			: undefined;

		const formattedText = formatScheduleForWhatsApp(store.formattedSelectedDate, store.items, {
			headline: store.scheduleHeadline || undefined,
			shareUrl
		});
		const ok = await copyTextToClipboard(formattedText);

		if (ok) {
			isCopiedWa = true;
			if (copyResetTimer) clearTimeout(copyResetTimer);
			copyResetTimer = setTimeout(() => {
				isCopiedWa = false;
				copyResetTimer = null;
			}, 2000);
			store.showToast('Jadwal udah disalin, tinggal paste ke WA!', 'mint');
		} else {
			store.showToast('Gagal nyalin jadwal, coba lagi ya.', 'coral');
		}
	}
</script>

<BackgroundOrnament />

<AppHeader
	totalCount={store.totalCount}
	completedCount={store.completedCount}
	onOpenMenu={openDrawer}
	onAdd={openAddModal}
	onRequestClearAll={() => (isClearConfirmOpen = true)}
/>

<main class="relative z-10 mx-auto w-full max-w-2xl flex-1 space-y-3 px-3 pt-2.5 pb-4 sm:space-y-4 sm:px-6 sm:pt-4">
	{#if store.connectionNotice}
		<div
			class="neo-border flex flex-wrap items-center justify-between gap-2 rounded-xl bg-butter/90 px-3 py-2 text-xs font-semibold leading-snug text-ink sm:text-[13px]"
			role="status"
		>
			<span class="min-w-0 flex-1">{store.connectionNotice}</span>
			<button
				type="button"
				onclick={() => (store.selectedDate ? store.retrySync() : store.init(initialSlug))}
				class="h-7 shrink-0 cursor-pointer rounded-lg border-[1.5px] border-ink bg-white px-2.5 font-display text-xs font-bold leading-none text-ink hover:bg-cream"
			>
				Coba Lagi
			</button>
		</div>
	{/if}

	{#if store.isLoading}
		<ScheduleSkeleton />
	{:else if store.notFoundSlug}
		<section class="neo-border neo-shadow rounded-2xl bg-white p-6 text-center sm:p-8">
			<div
				class="neo-border mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-butter font-display text-2xl font-bold text-ink"
				aria-hidden="true"
			>
				?
			</div>
			<h1 class="font-display text-xl font-bold leading-snug tracking-tight text-ink sm:text-[22px]">
				Jadwalnya gak ketemu nih
			</h1>
			<p class="mt-1.5 text-[13px] font-medium leading-relaxed text-slate-600 sm:text-sm">
				Link <span class="font-bold text-navy">/{store.notFoundSlug}</span> mungkin udah dihapus atau salah ketik.
			</p>
			<a
				href="/"
				class="neo-btn mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-navy px-5 font-display text-[13px] font-bold leading-none text-white hover:bg-navy-light sm:text-sm"
			>
				Balik ke Beranda
			</a>
		</section>
	{:else if store.isEmpty}
		<EmptyState onAdd={openAddModal} />
	{:else}
		<div class="space-y-3 sm:space-y-4">
			<TimelineToolbar
				headline={store.scheduleHeadline}
				formattedDate={store.formattedSelectedDate}
				totalCount={store.totalCount}
				completedCount={store.completedCount}
				progressPercent={store.progressPercent}
				syncStatus={store.syncStatus}
				isCopied={isCopiedWa}
				{isShareCopied}
				onCopyWhatsApp={handleCopyWhatsApp}
				onShare={handleShareLink}
				onUpdateHeadline={handleUpdateHeadline}
				onRetrySync={() => store.retrySync()}
				onRequestClearAll={() => (isClearConfirmOpen = true)}
			/>

			<div bind:this={timelineEl} class="relative">
				{#each store.items as item, idx (item.id)}
					<ScheduleCard
						{item}
						stepNumber={timelineDrag.getVisualRank(idx) + 1}
						isFirst={idx === 0}
						isLast={idx === store.items.length - 1}
						canDrag={store.items.length > 1}
						isDragging={timelineDrag.isItemDragging(idx)}
						dragStyle={timelineDrag.getItemStyle(idx)}
						isNewlyAdded={store.lastAddedId === item.id}
						onToggleComplete={(id) => store.toggleCompleted(id)}
						onMoveUp={(id) => store.move(id, -1)}
						onMoveDown={(id) => store.move(id, 1)}
						onEdit={openEditModal}
						onOpenOptions={(target) => openOptionsModal(target.id)}
						onDelete={(id) => store.remove(id)}
						onDragStart={(e) => handleTimelineDragStart(e, idx)}
						onDragMove={(e) => timelineDrag.move(e)}
						onDragEnd={(e) => timelineDrag.end(e)}
					/>
				{/each}

				<!-- Kartu Tambah Aktivitas Berikutnya -->
				<div class="relative flex items-start gap-2.5 pt-0.5 sm:gap-3.5">
					<div class="flex w-9 shrink-0 flex-col items-center sm:w-11">
						<div
							class="flex h-9 w-9 items-center justify-center rounded-xl border-[1.5px] border-dashed border-ink bg-butter font-display text-base font-bold text-ink shadow-[2px_2px_0px_#0F172A] sm:h-11 sm:w-11 sm:rounded-2xl sm:border-2"
							aria-hidden="true"
						>
							+
						</div>
					</div>

					<button
						type="button"
						onclick={openAddModal}
						class="flex min-h-[42px] flex-1 cursor-pointer items-center justify-between gap-2 rounded-xl border-[1.5px] border-dashed border-ink bg-white/90 px-3.5 py-2.5 text-left shadow-[2px_2px_0px_#0F172A] transition-all hover:bg-butter/35 active:translate-x-[1.5px] active:translate-y-[1.5px] active:shadow-none sm:min-h-[48px] sm:rounded-2xl sm:border-2 sm:px-4"
					>
						<span>
							<span class="block font-display text-[13px] font-bold leading-snug text-navy sm:text-sm">
								Bikin Aktivitas Berikutnya
							</span>
							<span class="block text-xs font-medium leading-snug tabular-nums text-slate-600">
								Lanjut ke urutan #{store.totalCount + 1}
							</span>
						</span>
					</button>
				</div>
			</div>
		</div>
	{/if}
</main>

<AppFooter onOpenEasterEgg={() => (isEasterEggOpen = true)} />

<!-- Tombol Tambah Melayang Ringkas Khusus Mobile -->
{#if hasFloatingMobileCta}
	<div class="pointer-events-none fixed right-3 bottom-3.5 z-30 sm:hidden">
		<button
			type="button"
			onclick={openAddModal}
			class="neo-btn pointer-events-auto inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full bg-navy px-4 font-display text-[13px] font-bold leading-none text-white hover:bg-navy-light"
		>
			<svg
				class="h-4 w-4 stroke-[3]"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<line x1="12" y1="5" x2="12" y2="19" />
				<line x1="5" y1="12" x2="19" y2="12" />
			</svg>
			<span>Bikin Aktivitas</span>
		</button>
	</div>
{/if}

<SavedSchedulesDrawer
	open={isDrawerOpen}
	savedSchedules={store.savedSchedules}
	activeDate={store.selectedDate}
	onClose={() => (isDrawerOpen = false)}
	onSelectSchedule={handleSelectSchedule}
	onCreateNew={handleCreateNewSchedule}
/>

<ScheduleModal
	open={isFormModalOpen}
	{editingItem}
	requireDate={requireDateInModal}
	savedDates={store.savedDatesSet}
	defaultStartTime={store.suggestNextStartTime()}
	onClose={closeFormModal}
	onSubmit={handleModalSubmit}
/>

<ScheduleOptionsModal
	open={Boolean(optionsModalItem)}
	activityTitle={optionsModalItem?.title ?? ''}
	options={optionsModalItem?.options ?? []}
	isShareCopied={isOptionShareCopied}
	onShare={optionsModalItem ? () => handleShareOptions(optionsModalItem.id) : undefined}
	onChange={(next) => {
		if (optionsModalItem) {
			store.updateOptions(optionsModalItem.id, next);
		}
	}}
	onClose={closeOptionsModal}
/>

<ConfirmDialog
	open={isClearConfirmOpen}
	title="Yakin mau hapus jadwal ini?"
	message="Semua aktivitas di jadwal ini bakal kehapus loh."
	confirmLabel="Ya, Hapus Aja"
	cancelLabel="Gak Jadi"
	onConfirm={handleConfirmClearAll}
	onCancel={() => (isClearConfirmOpen = false)}
/>

<EasterEggModal open={isEasterEggOpen} onClose={() => (isEasterEggOpen = false)} />

<ToastHost
	toasts={store.toasts}
	{hasFloatingMobileCta}
	onDismiss={(id) => store.dismissToast(id)}
/>
