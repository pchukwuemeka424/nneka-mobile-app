import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function normalizeNigeriaPhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('234') && digits.length >= 13) return `+${digits.slice(0, 13)}`;
  if (digits.startsWith('0') && digits.length >= 11) return `+234${digits.slice(1, 11)}`;
  if (digits.length === 10 && /^[789]/.test(digits)) return `+234${digits}`;
  if (input.trim().startsWith('+') && digits.length >= 10) return `+${digits}`;
  return digits.length >= 10 ? `+${digits}` : input.trim();
}

function isValidNigeriaPhone(input: string): boolean {
  return /^\+234[789]\d{9}$/.test(normalizeNigeriaPhone(input));
}

function phoneAsAuthEmail(phone: string): string {
  const digits = normalizeNigeriaPhone(phone).replace(/\D/g, '');
  return `nneka.${digits}@test.com`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    if (req.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = (await req.json()) as {
      phone?: string;
      password?: string;
      fullName?: string;
    };

    const phone = normalizeNigeriaPhone(body.phone ?? '');
    const password = body.password ?? '';
    const fullName = (body.fullName ?? '').trim();

    if (!fullName || !isValidNigeriaPhone(phone) || password.length < 8) {
      return new Response(
        JSON.stringify({
          error:
            'Enter your full name, a valid Nigerian phone number, and a password of at least 8 characters.',
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: 'Server is not configured.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const email = phoneAsAuthEmail(phone);
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        role: 'mother',
        phone,
      },
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('already') || msg.includes('registered')) {
        return new Response(
          JSON.stringify({ error: 'An account with this phone number already exists. Try logging in.' }),
          { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (data.user?.id) {
      await admin
        .from('profiles')
        .update({ phone, full_name: fullName })
        .eq('id', data.user.id);
    }

    return new Response(
      JSON.stringify({
        ok: true,
        userId: data.user?.id ?? null,
        email,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Could not create account.';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
