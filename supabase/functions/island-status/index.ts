// Supabase Edge Function: island-status
// Returns server timestamp, countdown to next UTC midnight fireworks, and greeting.
// 100% free & self-contained Deno runtime (no external APIs or secrets needed).

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const now = new Date();
  const nextMidnightUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
  );
  const secondsUntilMidnightUtc = Math.max(0, Math.round((nextMidnightUtc - now.getTime()) / 1000));

  const body = {
    island: 'Our Little Paradise',
    serverTime: now.toISOString(),
    secondsUntilMidnightUtc,
    message:
      secondsUntilMidnightUtc < 300
        ? 'The midnight fireworks are about to light up the lagoon!'
        : 'Every night at 12:00 AM, fireworks bloom over the Clock Tower.',
  };

  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
