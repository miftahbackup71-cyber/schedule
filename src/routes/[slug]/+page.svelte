<script lang="ts">
	import { page } from '$app/state';
	import ScheduleWorkspace from '#lib/components/ScheduleWorkspace.svelte';
</script>

<ScheduleWorkspace initialSlug={page.params.slug} />
