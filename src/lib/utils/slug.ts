const MAX_SLUG_LENGTH = 80;

/**
 * Mengubah judul jadwal menjadi slug URL-safe.
 * Jika hasil kosong (misalnya hanya emoji/simbol), fallback ke `jadwal-${fallbackDate}`.
 */
export function slugifyHeadline(headline: string, fallbackDate?: string): string {
	const cleaned = headline
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9\s-]/g, '')
		.trim()
		.replace(/[\s_-]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, MAX_SLUG_LENGTH)
		.replace(/-+$/g, '');

	if (cleaned) return cleaned;
	if (fallbackDate) return `jadwal-${fallbackDate}`;
	return 'jadwal';
}

export function buildShareUrl(origin: string, slug: string, optionsItemId?: string): string {
	const base = origin.replace(/\/+$/, '');
	const path = `${base}/${encodeURIComponent(slug)}`;
	if (!optionsItemId) return path;
	return `${path}?options=${encodeURIComponent(optionsItemId)}`;
}
