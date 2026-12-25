import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const FLW_BASE = 'https://api.flutterwave.com/v3';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export function flwKey(): string {
  const key = Deno.env.get('FLUTTERWAVE_SECRET_KEY');
  if (!key) throw new HttpError(503, 'Payments are not configured yet. Please try again later.');
  return key;
}

export type FlwResponse<T> = {
  ok: boolean;
  status: number;
  body: { status?: string; message?: string; data?: T; meta?: { authorization?: Record<string, unknown> } };
};

export async function flw<T = Record<string, unknown>>(
  path: string,
  init: { method?: string; body?: unknown } = {}
): Promise<FlwResponse<T>> {
  const res = await fetch(`${FLW_BASE}${path}`, {
    method: init.method ?? 'GET',
    headers: { Authorization: `Bearer ${flwKey()}`, 'Content-Type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok && body?.status === 'success', status: res.status, body };
}

export function newReference(prefix: 'nnk_pay' | 'nnk_wd' | 'nnk_rf'): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
}

/** Postgres RAISE messages arrive as "ERROR: ..."; keep only the human part. */
export function rpcError(message: string): HttpError {
  return new HttpError(400, message.replace(/^.*?ERROR:\s*/i, ''));
}

export function clients(req: Request) {
  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceKey) throw new HttpError(500, 'Server is not configured.');
  const authorization = req.headers.get('Authorization');
  if (!authorization) throw new HttpError(401, 'Missing authorization');
  const options = { auth: { autoRefreshToken: false, persistSession: false } };
  const user = createClient(url, anonKey, {
    ...options,
    global: { headers: { Authorization: authorization } },
  });
  const admin: SupabaseClient = createClient(url, serviceKey, options);
  return { user, admin };
}
