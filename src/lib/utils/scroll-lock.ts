let activeLocks = 0;
let prevHtmlOverflow = '';
let prevBodyOverflow = '';
let prevBodyPaddingRight = '';

/**
 * Mengunci scroll halaman utama dengan reference counter sehingga aman
 * untuk modal bersarang (mis. ScheduleOptionsModal di dalam ScheduleModal).
 */
export function lockBodyScroll(): () => void {
	if (typeof document === 'undefined' || typeof window === 'undefined') {
		return () => {};
	}

	if (activeLocks === 0) {
		const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
		prevHtmlOverflow = document.documentElement.style.overflow;
		prevBodyOverflow = document.body.style.overflow;
		prevBodyPaddingRight = document.body.style.paddingRight;

		document.documentElement.style.overflow = 'hidden';
		document.body.style.overflow = 'hidden';

		if (scrollbarWidth > 0) {
			document.body.style.paddingRight = `${scrollbarWidth}px`;
		}
	}

	activeLocks += 1;
	let released = false;

	return () => {
		if (released) return;
		released = true;
		activeLocks = Math.max(0, activeLocks - 1);

		if (activeLocks === 0) {
			document.documentElement.style.overflow = prevHtmlOverflow;
			document.body.style.overflow = prevBodyOverflow;
			document.body.style.paddingRight = prevBodyPaddingRight;
		}
	};
}
