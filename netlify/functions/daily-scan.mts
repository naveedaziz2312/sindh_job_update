// Netlify Scheduled Function: Runs daily at 23:00 UTC (04:00 AM Asia/Karachi)
export const config = {
  schedule: '0 23 * * *',
};

export default async function handler() {
  const appUrl = process.env.APP_URL?.trim();
  const cronSecret = process.env.NETLIFY_CRON_SECRET?.trim();

  if (!appUrl || !cronSecret) {
    console.log('[Sindh Jobs Netlify Cron] Set APP_URL and NETLIFY_CRON_SECRET in Netlify Environment Variables.');
    return new Response(
      JSON.stringify({ ok: false, reason: 'APP_URL or NETLIFY_CRON_SECRET not configured' }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );
  }

  const target = `${appUrl.replace(/\/$/, '')}/api/automation/cron`;
  const resp = await fetch(target, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cronSecret}`,
      'Content-Type': 'application/json',
    },
  });

  const body = await resp.text();
  return new Response(body, {
    status: resp.status,
    headers: { 'content-type': 'application/json' },
  });
}
