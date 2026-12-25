// Supabase Edge Function: ask-nneka
// Curated knowledge-base assistant for Cycle Intelligence. No LLM.
//   1. Safety screening first (region-aware escalation, never a diagnosis).
//   2. Keyword intent matching against curated answers (kb.ts).
//   3. Optional personalisation from public.ask_nneka_context(), which only
//      returns data when the user has turned on consent. The private
//      sexual-activity log is never used.
// Questions are not stored or logged.
//
// Auth: verify_jwt = true; the user's JWT is forwarded so RLS applies.

import { createClient } from 'npm:@supabase/supabase-js@2.49.1';

import {
  generateGroundedAnswer,
  loadUserContextSummary,
  sanitiseHistory,
  sanitiseLanguage,
  type ChatTurn,
  type NnekaLanguage,
} from './contextAndAi.ts';
import { matchIntents, personalLine, SUGGESTIONS, tokenize, type CycleContext, type KbAnswer } from './kb.ts';
import { screenQuestion, type Region } from './safety.ts';

const DISCLAIMER =
  'Ask Nneka gives general education, not medical advice or a diagnosis. Content is awaiting clinical review. If you are worried, speak to a health professional.';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

type ArticleRow = { slug: string; title: string; summary: string };

Deno.serve(async (req) => {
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

  let question = '';
  let history: ChatTurn[] = [];
  let language: NnekaLanguage = 'en';
  try {
    const body = await req.json();
    question = typeof body?.question === 'string' ? body.question.trim() : '';
    history = sanitiseHistory(body?.history);
    language = sanitiseLanguage(body?.language);
  } catch {
    return json({ error: 'Invalid request' }, 400);
  }
  if (question.length < 2 || question.length > 500) {
    return json({ error: 'Please ask a question between 2 and 500 characters.' }, 400);
  }

  const { data: ctxData } = await supabase.rpc('ask_nneka_context');
  const ctx: CycleContext = (ctxData as CycleContext | null) ?? { consented: false, region: 'NG' };
  const region = (ctx.region ?? 'NG') as Region;

  const safety = screenQuestion(question, region);

  // Self-harm: support first, nothing else competing for attention.
  if (safety.reasons.includes('self_harm')) {
    return json({ safety, answer: null, related: [], suggestions: [], contextUsed: false, disclaimer: DISCLAIMER });
  }

  const matches = matchIntents(question);
  let answer: KbAnswer | null = matches[0]?.intent.answer(ctx) ?? null;
  const secondary = matches[1] && matches[1].score >= matches[0]!.score - 1 ? matches[1].intent.answer(ctx) : null;

  // Article search (titles/summaries) for related reading and as a fallback.
  const { data: articles } = await supabase
    .from('educational_content')
    .select('slug, title, summary')
    .eq('locale', 'en');
  const rows = (articles ?? []) as ArticleRow[];
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  const tokens = new Set(tokenize(question));
  const searched = rows
    .map((r) => {
      const words = tokenize(`${r.title} ${r.summary}`);
      const score = words.reduce((s, w) => s + (tokens.has(w) ? 1 : 0), 0);
      return { r, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.r);

  const relatedSlugs = new Set<string>([
    ...(answer?.articles ?? []),
    ...(secondary?.articles ?? []),
    ...searched.map((r) => r.slug),
  ]);
  const related = Array.from(relatedSlugs)
    .map((slug) => bySlug.get(slug))
    .filter((r): r is ArticleRow => !!r)
    .slice(0, 4)
    .map((r) => ({ slug: r.slug, title: r.title, summary: r.summary }));

  const userCtx = await loadUserContextSummary(supabase, userData.user, ctx);
  const aiAnswer = await generateGroundedAnswer({
    question,
    history,
    language,
    userSummary: userCtx.summary,
    weekKnowledge: userCtx.weekKnowledge,
    kbAnswer: answer,
    secondaryAnswer: secondary,
    articles: related,
    safety: safety.level === 'none' ? null : safety,
  });

  if (aiAnswer) {
    answer = aiAnswer;
  } else if (!answer) {
    answer = related.length
      ? {
          title: 'Here is what may help',
          body: 'I could not find a direct answer, but these articles cover related topics. You can also rephrase your question.',
        }
      : {
          title: 'I can help with your cycle',
          body: 'I answer questions about periods, symptoms, PMS, fertility awareness, late periods, nutrition, exercise and when to get help. Try one of the suggestions below.',
        };
  }

  const contextUsed =
    userCtx.hasPersonalData ||
    (ctx.consented === true &&
      personalLine(ctx) !== null &&
      /cycle day|estimated|logged|your (period|usual|recorded|fertile)/i.test(answer.body));

  return json({
    safety: safety.level === 'none' ? null : safety,
    answer,
    alsoRelevant: !aiAnswer && secondary ? { title: secondary.title, body: secondary.body } : null,
    related,
    suggestions: aiAnswer || matches.length ? [] : SUGGESTIONS,
    contextUsed,
    consented: ctx.consented === true,
    disclaimer: DISCLAIMER,
  });
});
