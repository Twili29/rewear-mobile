// Shared Supabase client helper for Edge Functions using the new API key env vars:
//   - SUPABASE_PUBLISHABLE_KEYS (JSON map, e.g. {"default":"sb_publishable_..."})
//   - SUPABASE_SECRET_KEYS      (JSON map, e.g. {"default":"sb_secret_..."})
//
// Also accepts a plain string value in case a single key is supplied locally.

import { createClient, type User } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function extractKeyFromMap(raw: string | undefined, varName: string): string {
  if (!raw || !raw.trim()) {
    throw new Error(`Missing required environment variable: ${varName}`);
  }
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    const preferred = parsed.default;
    if (typeof preferred === 'string' && preferred.trim()) {
      return preferred.trim();
    }
    const first = Object.values(parsed).find(
      (value): value is string => typeof value === 'string' && value.trim().length > 0,
    );
    if (first) return first.trim();
    throw new Error(`No usable key found in JSON map ${varName}`);
  }
  return trimmed;
}

export function getSupabaseEdgeConfig() {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  if (!supabaseUrl) {
    throw new Error('Missing required environment variable: SUPABASE_URL');
  }
  const publishableKey = extractKeyFromMap(
    Deno.env.get('SUPABASE_PUBLISHABLE_KEYS'),
    'SUPABASE_PUBLISHABLE_KEYS',
  );
  const secretKey = extractKeyFromMap(
    Deno.env.get('SUPABASE_SECRET_KEYS'),
    'SUPABASE_SECRET_KEYS',
  );
  return { supabaseUrl, publishableKey, secretKey };
}

export function createAdminClient(supabaseUrl: string, secretKey: string) {
  return createClient(supabaseUrl, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function getAuthenticatedUser(
  req: Request,
  supabaseUrl: string,
  publishableKey: string,
): Promise<{ user: User | null; error?: string }> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { user: null, error: 'Missing Authorization Bearer token.' };
  }
  const jwt = authHeader.slice('Bearer '.length).trim();
  if (!jwt) {
    return { user: null, error: 'Empty Authorization Bearer token.' };
  }

  // Pass the user's JWT explicitly to getUser(jwt) so logged-in users authenticate cleanly
  // with both legacy HS256 and new asymmetric ES256/RS256 signing keys.
  const userClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: authHeader } },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data: { user }, error } = await userClient.auth.getUser(jwt);
  if (error || !user) {
    return { user: null, error: error?.message || 'Invalid or expired session.' };
  }
  return { user };
}
