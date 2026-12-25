// Supabase Edge Function: cycle-feeling-insight
// Analyses a user's daily "How are you feeling today?" check-in using OpenRouter
// and returns educational expectations and gentle self-care tips.
// CLINICAL REVIEW REQUIRED — educational only, never diagnostic.
//
// Secrets required on Supabase:
//   OPENROUTER_API_KEY
//   OPENROUTER_DEFAULT_MODEL (defaults to openai/gpt-4o-mini)

import { createClient } from 'npm:@supabase/supabase-js@2.49.1';

const DISCLAIMER =
  'Educational guidance only, not medical advice or a diagnosis. Content is awaiting clinical review. If you have severe or worrying symptoms, speak to a health professional.';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS },
  });
}

type RequestPayload = {
  date?: string;
  mood?: number | null;
  moodLabel?: string | null;
  energy?: number | null;
  energyLabel?: string | null;
  symptoms?: string[];
  notes?: string | null;
  phase?: string | null;
  cycleDay?: number | null;
  isLate?: boolean;
  daysLate?: number | null;
};

type InsightOutput = {
  summary: string;
  whatToExpect: string[];
  tips: string[];
  seekCareNote: string | null;
  disclaimer: string;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization');
  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!authHeader || !url || !anonKey) return json({ error: 'Unauthorised' }, 401);

  const supabase = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return json({ error: 'Unauthorised' }, 401);

  const apiKey = Deno.env.get('OPENROUTER_API_KEY');
  if (!apiKey) {
    return json({ error: 'AI insight service is not configured yet.' }, 503);
  }
  const model = Deno.env.get('OPENROUTER_DEFAULT_MODEL') || 'openai/gpt-4o-mini';

  let payload: RequestPayload = {};
  try {
    payload = (await req.json()) as RequestPayload;
  } catch {
    return json({ error: 'Invalid request body.' }, 400);
  }

  const symptoms = Array.isArray(payload.symptoms)
    ? payload.symptoms.filter((s): s is string => typeof s === 'string').slice(0, 12)
    : [];
  const notes = typeof payload.notes === 'string' ? payload.notes.trim().slice(0, 500) : '';

  const userSummary = [
    payload.date ? `Date: ${payload.date}` : null,
    payload.phase ? `Estimated cycle phase: ${payload.phase}` : null,
    typeof payload.cycleDay === 'number' ? `Cycle day: ${payload.cycleDay}` : null,
    payload.isLate ? `Period is estimated ${payload.daysLate ?? ''} day(s) late` : null,
    payload.moodLabel ? `Mood: ${payload.moodLabel} (${payload.mood ?? '-'}/5)` : null,
    payload.energyLabel ? `Energy: ${payload.energyLabel} (${payload.energy ?? '-'}/5)` : null,
    symptoms.length ? `Symptoms logged: ${symptoms.join(', ')}` : 'Symptoms logged: none',
    notes ? `User note: ${notes}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const systemPrompt = `You are Nneka, a warm, supportive maternal and menstrual health educational assistant.
Analyse the user's daily check-in and cycle context to explain what they may expect today and share practical, gentle self-care tips.

Rules:
- Never diagnose conditions or prescribe medication.
- Always treat cycle phase/dates as estimates, not medical fact or contraception.
- Be concise, empathetic, and plain-spoken.
- If the user mentions severe pain, heavy bleeding, fainting, fever, or severe distress/self-harm, include a clear "seekCareNote" advising prompt medical or crisis support. Otherwise set "seekCareNote" to null.
- Return ONLY valid JSON with this exact shape:
{
  "summary": "1-2 short sentences acknowledging how they feel today in context of their cycle.",
  "whatToExpect": ["2 to 3 short, specific bullet strings about what to expect today or over the next 1-2 days"],
  "tips": ["2 to 3 practical, gentle self-care tips tailored to their log"],
  "seekCareNote": null
}`;

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://nneka.app',
      'X-Title': 'Nneka Cycle Intelligence',
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userSummary },
      ],
    }),
  });

  if (!response.ok) {
    return json({ error: 'Could not generate AI insight right now. Please try again.' }, 502);
  }

  try {
    const completion = await response.json();
    const raw = completion?.choices?.[0]?.message?.content;
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed.summary !== 'string') {
      throw new Error('Unexpected AI response');
    }

    const output: InsightOutput = {
      summary: parsed.summary,
      whatToExpect: Array.isArray(parsed.whatToExpect)
        ? parsed.whatToExpect.filter((x: unknown): x is string => typeof x === 'string').slice(0, 4)
        : [],
      tips: Array.isArray(parsed.tips)
        ? parsed.tips.filter((x: unknown): x is string => typeof x === 'string').slice(0, 4)
        : [],
      seekCareNote: typeof parsed.seekCareNote === 'string' && parsed.seekCareNote.trim() ? parsed.seekCareNote.trim() : null,
      disclaimer: DISCLAIMER,
    };

    return json(output);
  } catch {
    return json({ error: 'Could not parse AI insight response.' }, 502);
  }
});
