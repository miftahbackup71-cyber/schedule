interface ItemSnapshot {
	top: number;
	height: number;
	midY: number;
}

export interface DragReorderOptions {
	onCommit: (fromIndex: number, toIndex: number) => void;
}

const AUTO_SCROLL_EDGE_PX = 64;
const AUTO_SCROLL_CONTAINER_EDGE_PX = 40;
const AUTO_SCROLL_MOVE_THRESHOLD_PX = 10;
const AUTO_SCROLL_MAX_SPEED = 10;
const SIBLING_TRANSITION = 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)';

/**
 * Controller drag-and-drop taktil berbasis Pointer Events & snapshot rect.
 * - Item yang di-drag mengapung mengikuti jari/kursor (translate3d + scale).
 * - Item lain bergeser halus mengisi ruang kosong (CSS transform).
 * - Perhitungan targetIndex memakai snapshot midY awal (anti-jitter).
 * - Mutasi data & sync server hanya dipanggil 1× saat dilepas (pointerup).
 * - Mendukung auto-scroll halus saat mendekati tepi atas/bawah container.
 */
export class DragReorderController {
	startIndex = $state(-1);
	targetIndex = $state(-1);
	offsetY = $state(0);

	private pointerId: number | null = null;
	private startY = 0;
	private lastClientY = 0;
	private hasMoved = false;
	private startScrollTop = 0;
	private dragStride = 0;
	private snapshots: ItemSnapshot[] = [];
	private scrollContainer: HTMLElement | null = null;
	private rafId: number | null = null;
	private onCommit: (fromIndex: number, toIndex: number) => void;

	isDragging = $derived(this.startIndex !== -1);

	constructor(options: DragReorderOptions) {
		this.onCommit = options.onCommit;
	}

	isItemDragging(index: number): boolean {
		return this.startIndex === index;
	}

	/**
	 * Posisi peringkat live saat item sedang di-drag (untuk preview warna/nomor Top 3).
	 */
	getVisualRank(index: number): number {
		if (!this.isDragging) return index;
		if (index === this.startIndex) return this.targetIndex;
		if (this.startIndex < this.targetIndex) {
			if (index > this.startIndex && index <= this.targetIndex) return index - 1;
		} else if (this.startIndex > this.targetIndex) {
			if (index >= this.targetIndex && index < this.startIndex) return index + 1;
		}
		return index;
	}

	getItemStyle(index: number): string {
		if (!this.isDragging) return '';

		if (index === this.startIndex) {
			return `transform: translate3d(0, ${this.offsetY}px, 0) scale(1.02); transition: none; position: relative; z-index: 30;`;
		}

		let shiftY = 0;
		if (this.startIndex < this.targetIndex) {
			if (index > this.startIndex && index <= this.targetIndex) {
				shiftY = -this.dragStride;
			}
		} else if (this.startIndex > this.targetIndex) {
			if (index >= this.targetIndex && index < this.startIndex) {
				shiftY = this.dragStride;
			}
		}

		return `transform: translate3d(0, ${shiftY}px, 0); transition: ${SIBLING_TRANSITION};`;
	}

	start(
		event: PointerEvent,
		index: number,
		elements: HTMLElement[],
		scrollContainer: HTMLElement | null = null
	): void {
		if (elements.length < 2) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;

		event.preventDefault();
		const target = event.currentTarget as HTMLElement | null;
		target?.setPointerCapture?.(event.pointerId);

		const rects = elements.map((el) => el.getBoundingClientRect());
		this.snapshots = rects.map((r) => ({
			top: r.top,
			height: r.height,
			midY: r.top + r.height / 2
		}));

		// Hitung jarak antar item secara akurat dari rect awal
		let gap = 8;
		if (index < rects.length - 1) {
			gap = Math.max(0, rects[index + 1].top - rects[index].bottom);
		} else if (index > 0) {
			gap = Math.max(0, rects[index].top - rects[index - 1].bottom);
		}

		this.dragStride = rects[index].height + gap;
		this.pointerId = event.pointerId;
		this.startY = event.clientY;
		this.lastClientY = event.clientY;
		this.hasMoved = false;
		this.scrollContainer = scrollContainer;
		this.startScrollTop = this.getScrollTop();
		this.startIndex = index;
		this.targetIndex = index;
		this.offsetY = 0;

		this.startAutoScrollLoop();
	}

	move(event: PointerEvent): void {
		if (!this.isDragging || this.pointerId !== event.pointerId) return;
		this.lastClientY = event.clientY;
		if (!this.hasMoved && Math.abs(event.clientY - this.startY) > AUTO_SCROLL_MOVE_THRESHOLD_PX) {
			this.hasMoved = true;
		}
		this.updatePosition();
	}

	end(event?: PointerEvent): void {
		if (!this.isDragging) return;
		if (event && this.pointerId !== event.pointerId) return;

		const from = this.startIndex;
		const to = this.targetIndex;

		this.reset();

		if (from !== -1 && to !== -1 && from !== to) {
			this.onCommit(from, to);
		}
	}

	cancel(): void {
		if (!this.isDragging) return;
		this.reset();
	}

	destroy(): void {
		this.stopAutoScrollLoop();
	}

	private getScrollTop(): number {
		if (this.scrollContainer) {
			return this.scrollContainer.scrollTop;
		}
		return typeof window !== 'undefined' ? window.scrollY : 0;
	}

	private updatePosition(): void {
		const draggedSnap = this.snapshots[this.startIndex];
		if (!draggedSnap) return;

		const scrollDelta = this.getScrollTop() - this.startScrollTop;
		const nextOffsetY = this.lastClientY - this.startY + scrollDelta;
		this.offsetY = nextOffsetY;

		const dragCenterY = draggedSnap.midY + nextOffsetY;
		let nextTarget = this.startIndex;

		if (nextOffsetY > 0) {
			for (let i = this.startIndex + 1; i < this.snapshots.length; i++) {
				if (dragCenterY > this.snapshots[i].midY) {
					nextTarget = i;
				}
			}
		} else if (nextOffsetY < 0) {
			for (let i = this.startIndex - 1; i >= 0; i--) {
				if (dragCenterY < this.snapshots[i].midY) {
					nextTarget = i;
				}
			}
		}

		if (nextTarget !== this.targetIndex) {
			this.targetIndex = nextTarget;
			if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
				try {
					navigator.vibrate(8);
				} catch {
					// Abaikan jika browser memblokir haptic
				}
			}
		}
	}

	private startAutoScrollLoop(): void {
		this.stopAutoScrollLoop();
		const tick = () => {
			if (!this.isDragging) {
				this.rafId = null;
				return;
			}

			let boundsTop = 0;
			let boundsBottom = typeof window !== 'undefined' ? window.innerHeight : 0;
			let edgePx = AUTO_SCROLL_EDGE_PX;

			if (this.scrollContainer) {
				const rect = this.scrollContainer.getBoundingClientRect();
				boundsTop = rect.top;
				boundsBottom = rect.bottom;
				edgePx = AUTO_SCROLL_CONTAINER_EDGE_PX;
			}

			let delta = 0;
			if (this.hasMoved) {
				const distTop = this.lastClientY - boundsTop;
				const distBottom = boundsBottom - this.lastClientY;

				if (distTop < edgePx) {
					const ratio = Math.min(1, Math.max(0, (edgePx - distTop) / edgePx));
					delta = -Math.ceil(ratio * AUTO_SCROLL_MAX_SPEED);
				} else if (distBottom < edgePx) {
					const ratio = Math.min(1, Math.max(0, (edgePx - distBottom) / edgePx));
					delta = Math.ceil(ratio * AUTO_SCROLL_MAX_SPEED);
				}
			}

			if (delta !== 0) {
				const prevScroll = this.getScrollTop();
				if (this.scrollContainer) {
					this.scrollContainer.scrollTop += delta;
				} else if (typeof window !== 'undefined') {
					window.scrollBy(0, delta);
				}
				if (this.getScrollTop() !== prevScroll) {
					this.updatePosition();
				}
			}

			this.rafId = requestAnimationFrame(tick);
		};
		this.rafId = requestAnimationFrame(tick);
	}

	private stopAutoScrollLoop(): void {
		if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
			cancelAnimationFrame(this.rafId);
			this.rafId = null;
		}
	}

	private reset(): void {
		this.stopAutoScrollLoop();
		this.pointerId = null;
		this.hasMoved = false;
		this.startIndex = -1;
		this.targetIndex = -1;
		this.offsetY = 0;
		this.snapshots = [];
		this.scrollContainer = null;
	}
}
