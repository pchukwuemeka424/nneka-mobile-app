import type { SupabaseClient, User } from 'npm:@supabase/supabase-js@2.49.1';

import type { CycleContext, KbAnswer } from './kb.ts';
import type { SafetyResult } from './safety.ts';

export type ChatTurn = {
  role: 'user' | 'assistant';
  text: string;
};

export type NnekaLanguage = 'en' | 'pcm';

const LANGUAGE_INSTRUCTIONS: Record<NnekaLanguage, string> = {
  en: 'Respond in warm, natural Nigerian English.',
  pcm: 'Respond in warm, natural Nigerian Pidgin (e.g. "How you dey?", "No worry", "Make sure say you rest well"). Keep any urgent medical terms clear.',
};

export function sanitiseLanguage(raw: unknown): NnekaLanguage {
  return raw === 'pcm' ? 'pcm' : 'en';
}

export type ArticleSnippet = {
  slug: string;
  title: string;
  summary: string;
};

const GROQ_MODEL = 'openai/gpt-oss-120b';

function gestationalWeek(edd: string | null | undefined): number | null {
  if (!edd) return null;
  const due = new Date(edd).getTime();
  if (Number.isNaN(due)) return null;
  const daysUntilDue = Math.round((due - Date.now()) / 86_400_000);
  const week = Math.floor((280 - daysUntilDue) / 7);
  return week >= 1 && week <= 44 ? week : null;
}

function firstName(full: string | null | undefined): string | null {
  const name = (full ?? '').trim().split(/\s+/)[0];
  return name ? name : null;
}

function logQueryError(label: string, error: { message?: string } | null) {
  if (error) console.error(`ask-nneka context: ${label} query failed: ${error.message ?? 'unknown error'}`);
}

/**
 * Loads the signed-in mother's app data (RLS-scoped) so Ask Nneka can address her by name and
 * answer from her pregnancy, appointments, check-ins, baby and cycle records. Also returns the
 * app's week-by-week pregnancy content for her current week as extra knowledge.
 */
export async function loadUserContextSummary(
  supabase: SupabaseClient,
  user: User,
  cycleCtx: CycleContext,
): Promise<{ summary: string; weekKnowledge: string; firstName: string | null; hasPersonalData: boolean }> {
  const userId = user.id;
  const [profileRes, pregRes, apptRes, checkinRes, babyRes] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', userId).maybeSingle(),
    supabase
      .from('pregnancies')
      .select('estimated_due_date, last_menstrual_period, status, is_active, birth_date, baby_sex, birth_weight_kg')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(3),
    supabase
      .from('appointments')
      .select('title, scheduled_at, location, status')
      .eq('user_id', userId)
      .gte('scheduled_at', new Date(Date.now() - 14 * 86_400_000).toISOString())
      .order('scheduled_at', { ascending: true })
      .limit(5),
    supabase
      .from('check_ins')
      .select('logged_at, mood, energy, pain, symptoms, weight_kg, systolic_bp, diastolic_bp, wellbeing_note')
      .eq('user_id', userId)
      .order('logged_at', { ascending: false })
      .limit(3),
    supabase
      .from('baby_care_progress')
      .select('birth_date, current_week, current_month')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  logQueryError('profiles', profileRes.error);
  logQueryError('pregnancies', pregRes.error);
  logQueryError('appointments', apptRes.error);
  logQueryError('check_ins', checkinRes.error);
  logQueryError('baby_care_progress', babyRes.error);

  const lines: string[] = [`Today's date: ${new Date().toISOString().slice(0, 10)}`];

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const fullName =
    (profileRes.data as { full_name?: string | null } | null)?.full_name ||
    (typeof meta.full_name === 'string' ? meta.full_name : null) ||
    (typeof meta.name === 'string' ? meta.name : null);
  const name = firstName(fullName);
  if (fullName) lines.push(`Mother's name: ${fullName} (call her ${name})`);

  type PregRow = {
    estimated_due_date?: string | null;
    last_menstrual_period?: string | null;
    status?: string | null;
    is_active?: boolean | null;
    birth_date?: string | null;
    baby_sex?: string | null;
    birth_weight_kg?: number | null;
  };
  const pregnancies = (pregRes.data ?? []) as PregRow[];
  const active = pregnancies.find((p) => p.is_active && p.status === 'active');
  const delivered = pregnancies.find((p) => p.status === 'delivered' || p.birth_date);
  let week: number | null = null;
  if (active?.estimated_due_date) {
    week = gestationalWeek(active.estimated_due_date);
    lines.push(
      `Currently pregnant: ${week ? `week ${week}` : 'week unknown'}, estimated due date ${active.estimated_due_date}` +
        (active.last_menstrual_period ? `, last menstrual period ${active.last_menstrual_period}` : '') +
        '.',
    );
  }
  if (delivered?.birth_date) {
    lines.push(
      `Baby born ${delivered.birth_date}` +
        (delivered.baby_sex && delivered.baby_sex !== 'unspecified' ? ` (a ${delivered.baby_sex})` : '') +
        (delivered.birth_weight_kg ? `, birth weight ${delivered.birth_weight_kg} kg` : '') +
        '.',
    );
  }

  const baby = babyRes.data as { birth_date?: string; current_week?: number; current_month?: number } | null;
  if (baby?.birth_date) {
    lines.push(`Baby care: baby is in week ${baby.current_week ?? '?'} (month ${baby.current_month ?? '?'}) of life.`);
  }

  const appts = (apptRes.data ?? []) as { title?: string; scheduled_at?: string; location?: string | null; status?: string }[];
  const upcoming = appts.filter((a) => a.status === 'scheduled' && (a.scheduled_at ?? '') >= new Date().toISOString());
  const recentPast = appts.filter((a) => (a.scheduled_at ?? '') < new Date().toISOString());
  if (upcoming.length) {
    lines.push(
      `Upcoming appointments: ${upcoming
        .slice(0, 3)
        .map((a) => `${a.title ?? 'Appointment'} on ${(a.scheduled_at ?? '').slice(0, 10)}${a.location ? ` at ${a.location}` : ''}`)
        .join('; ')}.`,
    );
  }
  if (recentPast.length) {
    lines.push(
      `Recent appointments: ${recentPast
        .slice(-2)
        .map((a) => `${a.title ?? 'Appointment'} on ${(a.scheduled_at ?? '').slice(0, 10)} (${a.status})`)
        .join('; ')}.`,
    );
  }

  type CheckIn = {
    logged_at?: string;
    mood?: number | null;
    energy?: number | null;
    pain?: number | null;
    symptoms?: string[] | null;
    weight_kg?: number | null;
    systolic_bp?: number | null;
    diastolic_bp?: number | null;
    wellbeing_note?: string | null;
  };
  const checkins = (checkinRes.data ?? []) as CheckIn[];
  for (const c of checkins) {
    const parts: string[] = [];
    if (c.mood != null) parts.push(`mood ${c.mood}/5`);
    if (c.energy != null) parts.push(`energy ${c.energy}/5`);
    if (c.pain != null) parts.push(`pain ${c.pain}/10`);
    if (c.weight_kg != null) parts.push(`weight ${c.weight_kg} kg`);
    if (c.systolic_bp != null && c.diastolic_bp != null) parts.push(`BP ${c.systolic_bp}/${c.diastolic_bp}`);
    if (c.symptoms?.length) parts.push(`symptoms: ${c.symptoms.join(', ').replace(/_/g, ' ')}`);
    if (c.wellbeing_note) parts.push(`she wrote: "${c.wellbeing_note.slice(0, 160)}"`);
    if (parts.length) lines.push(`Check-in ${(c.logged_at ?? '').slice(0, 10)}: ${parts.join(', ')}.`);
  }

  if (cycleCtx.consented && cycleCtx.has_prediction) {
    const parts: string[] = [];
    if (cycleCtx.cycle_day) parts.push(`cycle day ${cycleCtx.cycle_day}`);
    if (cycleCtx.phase) parts.push(`phase ${cycleCtx.phase}`);
    if (cycleCtx.next_period_start) parts.push(`next period estimated ${cycleCtx.next_period_start}`);
    if (cycleCtx.days_late && cycleCtx.days_late > 0) parts.push(`${cycleCtx.days_late} days late`);
    if (cycleCtx.baseline_length) parts.push(`usual cycle ${cycleCtx.baseline_length} days`);
    if (cycleCtx.recent_symptoms?.length) parts.push(`recent symptoms: ${cycleCtx.recent_symptoms.join(', ')}`);
    if (cycleCtx.pregnancy_intention) parts.push(`pregnancy intention: ${cycleCtx.pregnancy_intention}`);
    if (parts.length) lines.push(`Cycle tracker: ${parts.join(', ')}.`);
  }

  let weekKnowledge = '';
  if (week) {
    const { data, error } = await supabase
      .from('pregnancy_week_content')
      .select('week_number, baby_development, mother_changes, what_to_expect, nutrition, warning_signs')
      .eq('week_number', week)
      .maybeSingle();
    logQueryError('pregnancy_week_content', error);
    const w = data as Record<string, string | number> | null;
    if (w) {
      weekKnowledge =
        `Nneka app guide for pregnancy week ${w.week_number}:\n` +
        `Baby: ${w.baby_development}\nMother: ${w.mother_changes}\nWhat to expect: ${w.what_to_expect}\n` +
        `Nutrition: ${w.nutrition}\nWarning signs: ${w.warning_signs}`;
    }
  }

  return {
    summary: lines.join('\n'),
    weekKnowledge,
    firstName: name,
    hasPersonalData: lines.length > 1,
  };
}

export function sanitiseHistory(raw: unknown): ChatTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is { role: string; text: string } =>
        !!item &&
        typeof item === 'object' &&
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.text === 'string' &&
        item.text.trim().length > 0,
    )
    .slice(-10)
    .map((item) => ({
      role: item.role as 'user' | 'assistant',
      text: item.text.trim().slice(0, 600),
    }));
}

/**
 * Conversational answer grounded in the mother's app data, the app's knowledge base and the
 * conversation so far. Returns null when no model is configured or the call fails, so the caller
 * can fall back to the curated answer.
 */
export async function generateGroundedAnswer(params: {
  question: string;
  history: ChatTurn[];
  language?: NnekaLanguage;
  userSummary: string;
  weekKnowledge: string;
  kbAnswer: KbAnswer | null;
  secondaryAnswer: KbAnswer | null;
  articles: ArticleSnippet[];
  safety: SafetyResult | null;
}): Promise<KbAnswer | null> {
  const groqKey = Deno.env.get('GROQ_API_KEY');
  const openRouterKey = Deno.env.get('OPENROUTER_API_KEY');
  if (!groqKey && !openRouterKey) {
    console.error('ask-nneka ai: no GROQ_API_KEY or OPENROUTER_API_KEY configured');
    return null;
  }

  const knowledge: string[] = [];
  if (params.weekKnowledge) knowledge.push(params.weekKnowledge);
  if (params.kbAnswer) {
    knowledge.push(
      `Curated Nneka note "${params.kbAnswer.title}": ${params.kbAnswer.body}` +
        (params.kbAnswer.bullets?.length ? ` Points: ${params.kbAnswer.bullets.join('; ')}` : ''),
    );
  }
  if (params.secondaryAnswer) {
    knowledge.push(`Curated Nneka note "${params.secondaryAnswer.title}": ${params.secondaryAnswer.body}`);
  }
  if (params.articles.length) {
    knowledge.push(`App articles: ${params.articles.map((a) => `${a.title} — ${a.summary}`).join(' | ')}`);
  }
  if (params.safety) {
    knowledge.push(`SAFETY FLAG (${params.safety.level}): ${params.safety.title}. ${params.safety.message}`);
  }

  const lang = params.language ?? 'en';
  const systemPrompt = [
    "You are Nneka, a warm, caring Nigerian maternal and women's health companion in the Nneka app. You are not just a Q&A bot — you are a supportive companion, trusted sister, and experienced Nigerian midwife who answers clearly and calmly.",
    '',
    'Language:',
    `- ${LANGUAGE_INSTRUCTIONS[lang]}`,
    '- You are fluent in English and Nigerian Pidgin. If the mother speaks or writes in Pidgin or asks you to switch between English and Pidgin, switch immediately and reply naturally in that language.',
    '',
    'How to be a great companion:',
    "- Answer the mother's actual question or message directly. Do not change the topic to periods or anything else she did not ask about.",
    '- Use her name naturally (not in every sentence). Use her own app data below whenever it is relevant: pregnancy week, due date, appointments, check-in symptoms, mood, BP, baby, or cycle.',
    '- Start with a direct answer to the question she asked, in the first sentence. No preamble.',
    '- Keep a plain, calm tone. Do not exaggerate: no exclamation marks, no "so happy for you", "amazing", "wonderful" or similar praise, and no dramatic sympathy unless she describes something distressing. Acknowledge a feeling she expresses in one short sentence.',
    '- Remember what was said earlier in this conversation, but do not repeat her name or the baby\'s name in every reply.',
    '- Do not end an answer with a check-in question. Never add generic questions such as "how is your little one?", "how is baby settling in?" or "how are you feeling today?" after answering. Ask a follow-up question only when you genuinely need more information from her to answer what she asked.',
    '- If she greets you, says she wants to talk, or asks you to check in on her, greet her briefly by name, without exaggeration, and ask one simple question about her day.',
    '- The knowledge notes below are reference material. Use them only when they fit the question; never paste them word for word.',
    '- Educational support only: no diagnoses, no drug names or doses. For warning signs, tell her clearly to contact her midwife, doctor or hospital, or use SOS in the app.',
    '- Keep it to 2 to 4 short spoken-style sentences, plain text, no lists, no markdown, no emojis.',
    '',
    `MOTHER'S APP DATA:\n${params.userSummary || 'Nothing recorded yet.'}`,
    '',
    `KNOWLEDGE NOTES:\n${knowledge.length ? knowledge.join('\n\n') : 'None matched; use general, safe maternal health knowledge.'}`,
  ].join('\n');

  const messages = [
    { role: 'system', content: systemPrompt },
    ...params.history.map((h) => ({ role: h.role, content: h.text })),
    { role: 'user', content: params.question },
  ];

  const endpoint = groqKey
    ? 'https://api.groq.com/openai/v1/chat/completions'
    : 'https://openrouter.ai/api/v1/chat/completions';
  const body = groqKey
    ? { model: GROQ_MODEL, messages, temperature: 0.6, max_completion_tokens: 900, reasoning_effort: 'low' }
    : {
        model: Deno.env.get('OPENROUTER_DEFAULT_MODEL') || 'openai/gpt-4o-mini',
        messages,
        temperature: 0.6,
        max_tokens: 400,
      };

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${groqKey ?? openRouterKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      console.error(`ask-nneka ai: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
      return null;
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const reply = data.choices?.[0]?.message?.content?.replace(/[*#`]+/g, '').trim();
    if (!reply) {
      console.error('ask-nneka ai: empty reply');
      return null;
    }
    return {
      title: 'Nneka',
      body: reply,
      links: params.kbAnswer?.links,
      articles: params.kbAnswer?.articles,
    };
  } catch (err) {
    console.error('ask-nneka ai error', err instanceof Error ? err.message : String(err));
    return null;
  }
}
