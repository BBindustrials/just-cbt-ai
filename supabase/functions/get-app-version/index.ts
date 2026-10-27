// @ts-nocheck
// Public endpoint — no auth required.
// Returns the app_version JSON from platform_settings, cached for 5 min.
// Runs on Deno (Supabase Edge Runtime), NOT in the React app.
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  const { data, error } = await supabase
    .from('platform_settings')
    .select('value')
    .eq('key', 'app_version')
    .single();

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify(data?.value ?? {}), {
    headers: {
      ...cors,
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=300',
    },
  });
});