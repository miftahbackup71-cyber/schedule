<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import type { ScheduleOption } from '#lib/types/schedule.ts';
	import { DragReorderController } from '#lib/utils/drag-reorder.svelte.ts';
	import { lockBodyScroll } from '#lib/utils/scroll-lock.ts';

	interface Props {
		open: boolean;
		activityTitle?: string;
		options: ScheduleOption[];
		onChange: (nextOptions: ScheduleOption[]) => void;
		onShare?: () => void;
		isShareCopied?: boolean;
		onClose: () => void;
	}

	let {
		open,
		activityTitle = '',
		options,
		onChange,
		onShare,
		isShareCopied = false,
		onClose
	}: Props = $props();

	let newOptionText = $state('');
	let inputEl = $state<HTMLInputElement | null>(null);
	let scrollContainerEl = $state<HTMLDivElement | null>(null);
	let listEl = $state<HTMLOListElement | null>(null);

	const drag = new DragReorderController({
		onCommit: (fromIndex, toIndex) => {
			moveOptionTo(fromIndex, toIndex);
		}
	});

	onDestroy(() => {
		drag.destroy();
	});

	function createOptionId(): string {
		if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
			return crypto.randomUUID();
		}
		return `opt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
	}

	$effect(() => {
		if (!open) return;
		return lockBodyScroll();
	});

	$effect(() => {
		if (open) {
			newOptionText = '';
		}
		untrack(() => drag.cancel());
	});

	function handleKeydown(event: KeyboardEvent) {
		if (open && event.key === 'Escape') {
			event.preventDefault();
			event.stopPropagation();
			onClose();
		}
	}

	function handleAddOption(event: SubmitEvent) {
		event.preventDefault();
		const trimmed = newOptionText.trim();
		if (!trimmed) {
			inputEl?.focus();
			return;
		}
		onChange([...options, { id: createOptionId(), label: trimmed }]);
		newOptionText = '';
		inputEl?.focus();
	}

	function moveOption(index: number, direction: -1 | 1) {
		moveOptionTo(index, index + direction);
	}

	function moveOptionTo(fromIndex: number, toIndex: number) {
		if (
			fromIndex === toIndex ||
			fromIndex < 0 ||
			toIndex < 0 ||
			fromIndex >= options.length ||
			toIndex >= options.length
		) {
			return;
		}
		const next = [...options];
		const [moved] = next.splice(fromIndex, 1);
		next.splice(toIndex, 0, moved);
		onChange(next);
	}

	function handleDragStart(event: PointerEvent, index: number) {
		if (!listEl) return;
		const rows = Array.from(listEl.children) as HTMLElement[];
		drag.start(event, index, rows, scrollContainerEl);
	}

	function removeOption(id: string) {
		onChange(options.filter((opt) => opt.id !== id));
	}

	function getRankRowClass(rankIndex: number): string {
		if (rankIndex === 0) return 'bg-butter';
		if (rankIndex === 1) return 'bg-skypop/50';
		if (rankIndex === 2) return 'bg-mintpop/50';
		return 'bg-white';
	}

	function getRankBadgeClass(rankIndex: number): string {
		if (rankIndex < 3) return 'bg-navy text-white';
		return 'bg-cream text-slate-600';
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
	<div class="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4">
		<button
			type="button"
			aria-label="Tutup daftar pilihan"
			onclick={onClose}
			class="fixed inset-0 cursor-default touch-none overscroll-none bg-ink/55 backdrop-blur-[2px]"
		></button>

		<div
			role="dialog"
			aria-modal="true"
			aria-labelledby="options-modal-title"
			tabindex="-1"
			class="neo-border neo-shadow-lg animate-pop-in relative z-10 flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white"
		>
			<!-- Header Modal -->
			<div
				class="flex shrink-0 items-center justify-between gap-3 border-b-2 border-ink bg-navy px-4 py-3 text-white sm:px-5 sm:py-3.5"
			>
				<div class="min-w-0 flex-1">
					<h2
						id="options-modal-title"
						class="font-display text-base font-bold tracking-tight sm:text-lg"
					>
						Daftar Pilihan
					</h2>
					{#if activityTitle}
						<p class="truncate text-xs font-medium leading-snug text-navy-soft">
							{activityTitle}
						</p>
					{/if}
				</div>

				<button
					type="button"
					onclick={onClose}
					aria-label="Tutup"
					class="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border-2 border-ink bg-coralpop font-display text-sm font-bold leading-none text-ink shadow-[2px_2px_0px_#0F172A] hover:bg-red-300"
				>
					✕
				</button>
			</div>

			<!-- Input Tambah Pilihan -->
			<form
				onsubmit={handleAddOption}
				class="flex shrink-0 items-center gap-2 border-b border-dashed border-slate-300 bg-cream/70 p-3.5 sm:px-5"
			>
				<input
					bind:this={inputEl}
					type="text"
					maxlength="100"
					bind:value={newOptionText}
					placeholder="Contoh: Sate Maranggi, Bakmi GM..."
					aria-label="Tambah pilihan baru"
					class="neo-input h-10 min-w-0 flex-1 rounded-xl bg-white px-3 text-base font-semibold text-ink placeholder:text-slate-500 sm:text-[15px]"
				/>
				<button
					type="submit"
					disabled={!newOptionText.trim()}
					class="neo-btn-sm h-10 shrink-0 cursor-pointer rounded-xl bg-butter px-3.5 font-display text-[13px] font-bold leading-none text-ink hover:bg-yellow-300 sm:text-sm"
				>
					+ Tambah
				</button>
			</form>

			<!-- Daftar Pilihan -->
			<div bind:this={scrollContainerEl} class="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 sm:py-5">
				{#if options.length === 0}
					<div class="neo-border rounded-xl bg-cream/60 p-5 text-center">
						<p class="font-display text-sm font-bold leading-snug text-ink">Belum ada pilihan nih</p>
						<p class="mt-1 text-xs font-medium leading-relaxed text-slate-600">
							Tambahin pilihan makanan, tempat, atau ide lainnya di atas. 3 urutan teratas bakal otomatis disorot.
						</p>
					</div>
				{:else}
					<p class="mb-2.5 text-xs font-semibold leading-snug text-slate-600">
						Seret ikon ⋮⋮ atau pakai panah ↑/↓ buat ngurutin — 3 teratas jadi pilihan utama.
					</p>

					<ol bind:this={listEl} class="space-y-2">
						{#each options as option, idx (option.id)}
							{@const isDragging = drag.isItemDragging(idx)}
							{@const visualRank = drag.getVisualRank(idx)}
							<li
								style={drag.getItemStyle(idx)}
								class="neo-border flex items-center gap-1.5 rounded-xl px-2 py-2 will-change-transform sm:gap-2 sm:px-3 {getRankRowClass(
									visualRank
								)} {isDragging ? 'neo-shadow-lg ring-2 ring-navy/25' : ''}"
							>
								{#if options.length > 1}
									<button
										type="button"
										onpointerdown={(e) => handleDragStart(e, idx)}
										onpointermove={(e) => drag.move(e)}
										onpointerup={(e) => drag.end(e)}
										onpointercancel={(e) => drag.end(e)}
										aria-label="Seret untuk mengurutkan {option.label}"
										title="Seret untuk mengurutkan"
										class="flex h-8 w-6 shrink-0 cursor-grab touch-none select-none items-center justify-center rounded-md text-slate-600 hover:bg-black/5 active:cursor-grabbing"
									>
										<svg
											class="h-4 w-4"
											viewBox="0 0 16 16"
											fill="currentColor"
											aria-hidden="true"
										>
											<circle cx="5.5" cy="3.5" r="1.3" />
											<circle cx="10.5" cy="3.5" r="1.3" />
											<circle cx="5.5" cy="8" r="1.3" />
											<circle cx="10.5" cy="8" r="1.3" />
											<circle cx="5.5" cy="12.5" r="1.3" />
											<circle cx="10.5" cy="12.5" r="1.3" />
										</svg>
									</button>
								{/if}

								<span
									class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-ink font-display text-xs font-bold tabular-nums transition-colors {getRankBadgeClass(
										visualRank
									)}"
								>
									#{visualRank + 1}
								</span>

								<span
									class="min-w-0 flex-1 break-words font-display text-sm font-bold leading-snug text-ink"
								>
									{option.label}
								</span>

								<div class="flex shrink-0 items-center gap-1">
									<button
										type="button"
										onclick={() => moveOption(idx, -1)}
										disabled={idx === 0 || drag.isDragging}
										aria-label="Naikkan {option.label}"
										title="Naikkan urutan"
										class="neo-btn-sm flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white font-display text-xs font-bold text-ink hover:bg-skypop"
									>
										↑
									</button>
									<button
										type="button"
										onclick={() => moveOption(idx, 1)}
										disabled={idx === options.length - 1 || drag.isDragging}
										aria-label="Turunkan {option.label}"
										title="Turunkan urutan"
										class="neo-btn-sm flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white font-display text-xs font-bold text-ink hover:bg-skypop"
									>
										↓
									</button>
									<button
										type="button"
										onclick={() => removeOption(option.id)}
										disabled={drag.isDragging}
										aria-label="Hapus {option.label}"
										title="Hapus pilihan"
										class="neo-btn-sm flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white font-display text-xs font-bold text-ink hover:bg-coralpop"
									>
										✕
									</button>
								</div>
							</li>
						{/each}
					</ol>
				{/if}
			</div>

			<!-- Footer -->
			<div
				class="flex shrink-0 items-center justify-between gap-2 border-t border-dashed border-slate-300 bg-white px-4 py-3 sm:px-5"
			>
				<span class="min-w-0 truncate text-xs font-semibold tabular-nums text-slate-600">
					{options.length} pilihan
				</span>
				<div class="flex shrink-0 items-center gap-2">
					{#if onShare && options.length > 0}
						<button
							type="button"
							onclick={onShare}
							class="neo-btn-sm inline-flex h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 font-display text-[13px] font-bold leading-none text-ink transition-colors sm:text-sm {isShareCopied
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
								<span>Disalin</span>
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
					{/if}
					<button
						type="button"
						onclick={onClose}
						class="neo-btn h-10 cursor-pointer rounded-xl bg-navy px-5 font-display text-[13px] font-bold leading-none text-white hover:bg-navy-light sm:text-sm"
					>
						Selesai
					</button>
				</div>
			</div>
		</div>
	</div>
{/if}
