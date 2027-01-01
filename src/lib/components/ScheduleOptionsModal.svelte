<script lang="ts">
	import type { ScheduleOption } from '#lib/types/schedule.ts';

	interface Props {
		open: boolean;
		activityTitle?: string;
		options: ScheduleOption[];
		onChange: (nextOptions: ScheduleOption[]) => void;
		onClose: () => void;
	}

	let { open, activityTitle = '', options, onChange, onClose }: Props = $props();

	let newOptionText = $state('');
	let inputEl = $state<HTMLInputElement | null>(null);

	function createOptionId(): string {
		if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
			return crypto.randomUUID();
		}
		return `opt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
	}

	$effect(() => {
		if (open) {
			newOptionText = '';
			const timer = setTimeout(() => {
				inputEl?.focus();
			}, 60);
			return () => clearTimeout(timer);
		}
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
		const target = index + direction;
		if (target < 0 || target >= options.length) return;
		const next = [...options];
		[next[index], next[target]] = [next[target], next[index]];
		onChange(next);
	}

	function removeOption(id: string) {
		onChange(options.filter((opt) => opt.id !== id));
	}

	function getRankRowClass(index: number): string {
		if (index === 0) return 'bg-butter';
		if (index === 1) return 'bg-skypop/50';
		if (index === 2) return 'bg-mintpop/50';
		return 'bg-white';
	}

	function getRankBadgeClass(index: number): string {
		if (index < 3) return 'bg-navy text-white';
		return 'bg-cream text-slate-600';
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
	<div class="fixed inset-0 z-[60] flex items-end justify-center p-0 sm:items-center sm:p-4">
		<button
			type="button"
			aria-label="Tutup daftar pilihan"
			onclick={onClose}
			class="fixed inset-0 cursor-default bg-ink/55 backdrop-blur-[2px]"
		></button>

		<div
			role="dialog"
			aria-modal="true"
			aria-labelledby="options-modal-title"
			tabindex="-1"
			class="neo-border neo-shadow-lg animate-sheet-up relative z-10 flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-white sm:rounded-2xl"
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
						<p class="truncate text-xs font-medium text-navy-soft">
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
					class="neo-input h-10 min-w-0 flex-1 rounded-xl bg-white px-3 text-base font-semibold text-ink placeholder:text-slate-400 sm:text-sm"
				/>
				<button
					type="submit"
					disabled={!newOptionText.trim()}
					class="neo-btn-sm h-10 shrink-0 cursor-pointer rounded-xl bg-butter px-3.5 font-display text-xs font-bold text-ink hover:bg-yellow-300 sm:text-sm"
				>
					+ Tambah
				</button>
			</form>

			<!-- Daftar Pilihan -->
			<div class="flex-1 overflow-y-auto p-3.5 sm:p-5">
				{#if options.length === 0}
					<div class="neo-border rounded-xl bg-cream/60 p-5 text-center">
						<p class="font-display text-sm font-bold text-ink">Belum ada pilihan nih</p>
						<p class="mt-1 text-xs font-medium text-slate-500">
							Tambahin pilihan makanan, tempat, atau ide lainnya di atas. 3 urutan teratas bakal otomatis disorot.
						</p>
					</div>
				{:else}
					<p class="mb-2.5 text-[11px] font-semibold text-slate-500">
						Urutkan pakai panah naik/turun — 3 teratas jadi pilihan utama.
					</p>

					<ol class="space-y-2">
						{#each options as option, idx (option.id)}
							<li
								class="neo-border flex items-center gap-2 rounded-xl px-2.5 py-2 transition-colors sm:px-3 {getRankRowClass(
									idx
								)}"
							>
								<span
									class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-ink font-display text-xs font-bold {getRankBadgeClass(
										idx
									)}"
								>
									#{idx + 1}
								</span>

								<span
									class="min-w-0 flex-1 break-words font-display text-xs font-bold leading-snug text-ink sm:text-sm"
								>
									{option.label}
								</span>

								<div class="flex shrink-0 items-center gap-1">
									<button
										type="button"
										onclick={() => moveOption(idx, -1)}
										disabled={idx === 0}
										aria-label="Naikkan {option.label}"
										title="Naikkan urutan"
										class="neo-btn-sm flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white font-display text-xs font-bold text-ink hover:bg-skypop"
									>
										↑
									</button>
									<button
										type="button"
										onclick={() => moveOption(idx, 1)}
										disabled={idx === options.length - 1}
										aria-label="Turunkan {option.label}"
										title="Turunkan urutan"
										class="neo-btn-sm flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white font-display text-xs font-bold text-ink hover:bg-skypop"
									>
										↓
									</button>
									<button
										type="button"
										onclick={() => removeOption(option.id)}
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
				<span class="text-xs font-semibold text-slate-500">
					{options.length} pilihan
				</span>
				<button
					type="button"
					onclick={onClose}
					class="neo-btn h-10 cursor-pointer rounded-xl bg-navy px-5 font-display text-xs font-bold text-white hover:bg-navy-light sm:text-sm"
				>
					Selesai
				</button>
			</div>
		</div>
	</div>
{/if}
