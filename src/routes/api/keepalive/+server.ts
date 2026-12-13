import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getSupabaseClient } from '#lib/supabase/client.ts';

export const GET: RequestHandler = async () => {
	const supabase = getSupabaseClient();
	const { error } = await supabase.from('schedules').select('id').limit(1);

	if (error) {
		return json(
			{ ok: false, error: error.message, timestamp: new Date().toISOString() },
			{ status: 500 }
		);
	}

	return json({ ok: true, timestamp: new Date().toISOString() });
};
