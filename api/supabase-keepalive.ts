import { handleSchedule } from '@vercel/schedules';

export const POST = handleSchedule(async (metadata) => {
  const supabaseUrl = process.env.VITE_SUPABASE_URL?.replace(/\/+$/, '');
  const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY');
  }

  const endpoint = `${supabaseUrl}/rest/v1/store_settings?select=id&limit=1`;
  const response = await fetch(endpoint, {
    method: 'GET',
    signal: AbortSignal.timeout(8000),
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Supabase keep-alive failed with HTTP ${response.status}`);
  }

  const rows = (await response.json()) as unknown[];
  console.log(
    `[supabase-keepalive] OK executionId=${metadata.executionId} scheduledAt=${metadata.scheduledAt.toISOString()} rows=${Array.isArray(rows) ? rows.length : 0}`,
  );
});
