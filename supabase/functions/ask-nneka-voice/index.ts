// Supabase Edge Function: ask-nneka-voice
// Voice-enabled Ask Nneka (adapted from edu-javis Angela voice pipeline):
//   1. Transcribes recorded audio (base64 m4a/webm) via Groq Whisper or OpenAI Whisper.
//   2. Runs the same safety-first screening & curated KB matching as ask-nneka.
//   3. Optionally synthesises warm spoken MP3 via OpenAI TTS (mobile falls back to expo-speech).
// Audio and questions are never stored or logged.
//
// Auth: verify_jwt = true; the user's JWT is forwarded so RLS applies.

import { createClient } from 'npm:@supabase/supabase-js@2.49.1';

import { edgeTts } from './edgeTts.ts';

import {
  generateGroundedAnswer,
  loadUserContextSummary,
  sanitiseHistory,
  sanitiseLanguage,
  type ChatTurn,
  type NnekaLanguage,
} from '../ask-nneka/contextAndAi.ts';
import { matchIntents, personalLine, SUGGESTIONS, tokenize, type CycleContext, type KbAnswer } from '../ask-nneka/kb.ts';
import { screenQuestion, type Region } from '../ask-nneka/safety.ts';

const MICROSOFT_NG_VOICE = 'en-NG-EzinneNeural';

const DISCLAIMER =
  'Ask Nneka gives general education, not medical advice or a diagnosis. Content is awaiting clinical review. If you are worried, speak to a health professional.';

const SILENCE_HALLUCINATIONS = new Set([
  '',
  'you',
  'thank you',
  'thanks',
  'thanks for watching',
  'bye',
  'okay',
  'hmm',
  'uh',
]);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function decodeBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function encodeBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

async function transcribeAudio(
  audioBase64: string,
  format: string,
  language: NnekaLanguage = 'en',
): Promise<{ ok: true; text: string } | { ok: false; code: 'stt_unavailable' | 'stt_failed' | 'no_speech'; message: string }> {
  const groqKey = Deno.env.get('GROQ_API_KEY');
  const openaiKey = Deno.env.get('OPENAI_API_KEY');
  if (!groqKey && !openaiKey) {
    return {
      ok: false,
      code: 'stt_unavailable',
      message: 'Voice transcription is not configured yet. You can type your question and Nneka will still read the answer aloud.',
    };
  }

  const ext = format === 'webm' ? 'webm' : 'm4a';
  const mime = format === 'webm' ? 'audio/webm' : 'audio/mp4';
  const bytes = decodeBase64(audioBase64);
  const blob = new Blob([bytes], { type: mime });

  const form = new FormData();
  form.append('file', blob, `question.${ext}`);
  form.append('model', groqKey ? 'whisper-large-v3-turbo' : 'whisper-1');
  if (language === 'pcm') {
    form.append('prompt', 'Nneka, Nigerian Pidgin, How you dey, abeg, wahala, belle, pikin.');
  } else {
    form.append('language', 'en');
  }

  const endpoint = groqKey
    ? 'https://api.groq.com/openai/v1/audio/transcriptions'
    : 'https://api.openai.com/v1/audio/transcriptions';
  const apiKey = groqKey ?? openaiKey!;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });
    if (!res.ok) {
      return { ok: false, code: 'stt_failed', message: 'I could not hear that clearly. Please try again.' };
    }
    const payload = (await res.json()) as { text?: string };
    const text = (payload.text ?? '').trim();
    const plain = text.toLowerCase().replace(/[.,!?]+/g, '').trim();
    if (!text || text.length < 2 || SILENCE_HALLUCINATIONS.has(plain)) {
      return { ok: false, code: 'no_speech', message: 'I did not quite catch that. Try speaking a little closer to the mic.' };
    }
    return { ok: true, text: text.slice(0, 500) };
  } catch {
    return { ok: false, code: 'stt_failed', message: 'I could not hear that clearly. Please try again.' };
  }
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function synthesiseMicrosoftAzure(text: string): Promise<string | null> {
  const key = Deno.env.get('AZURE_SPEECH_KEY');
  const region = Deno.env.get('AZURE_SPEECH_REGION');
  if (!key || !region) return null;
  try {
    const ssml = `<speak version='1.0' xml:lang='en-NG'><voice xml:lang='en-NG' xml:gender='Female' name='${MICROSOFT_NG_VOICE}'>${escapeXml(text.slice(0, 1400))}</voice></speak>`;
    const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': key,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      },
      body: ssml,
    });
    if (!res.ok) {
      console.error(`azure tts failed: HTTP ${res.status}`);
      return null;
    }
    return encodeBase64(new Uint8Array(await res.arrayBuffer()));
  } catch (err) {
    console.error('azure tts error', err);
    return null;
  }
}

async function synthesiseMicrosoftEdge(text: string): Promise<string | null> {
  try {
    return encodeBase64(await edgeTts(text.slice(0, 1400), MICROSOFT_NG_VOICE));
  } catch (err) {
    console.error('edge tts error', err instanceof Error ? err.message : JSON.stringify(err));
    return null;
  }
}

/** Nigerian female voice only (Microsoft en-NG-EzinneNeural); returns null rather than another accent. */
async function synthesiseSpeech(text: string): Promise<string | null> {
  const clean = text.replace(/[*_#`>]+/g, '').replace(/\s+/g, ' ').trim();
  if (!clean) return null;

  const azure = await synthesiseMicrosoftAzure(clean);
  if (azure) return azure;

  return synthesiseMicrosoftEdge(clean);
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

  let audioBase64 = '';
  let format = 'm4a';
  let ttsText = '';
  let history: ChatTurn[] = [];
  let language: NnekaLanguage = 'en';
  try {
    const body = await req.json();
    audioBase64 = typeof body?.audioBase64 === 'string' ? body.audioBase64 : '';
    format = body?.format === 'webm' ? 'webm' : 'm4a';
    ttsText = typeof body?.text === 'string' ? body.text.trim() : '';
    history = sanitiseHistory(body?.history);
    language = sanitiseLanguage(body?.language);
  } catch {
    return json({ error: 'Invalid request' }, 400);
  }

  // Text-to-speech only mode (used when reading typed answers or tapping Listen)
  if (ttsText && !audioBase64) {
    const outAudio = await synthesiseSpeech(ttsText);
    return json({ audioBase64: outAudio, voice: MICROSOFT_NG_VOICE });
  }

  if (!audioBase64 || audioBase64.length > 6_000_000) {
    return json({ error: 'Audio recording is missing or too large.' }, 400);
  }

  const stt = await transcribeAudio(audioBase64, format, language);
  if (!stt.ok) {
    return json({
      transcript: '',
      response: null,
      audioBase64: null,
      errorCode: stt.code,
      errorMessage: stt.message,
    });
  }

  const question = stt.text;
  const { data: ctxData } = await supabase.rpc('ask_nneka_context');
  const ctx: CycleContext = (ctxData as CycleContext | null) ?? { consented: false, region: 'NG' };
  const region = (ctx.region ?? 'NG') as Region;

  const safety = screenQuestion(question, region);

  if (safety.reasons.includes('self_harm')) {
    const spoken = safety.message || 'Please reach out to someone you trust or emergency support right now.';
    const audio = await synthesiseSpeech(spoken);
    return json({
      transcript: question,
      response: {
        safety,
        answer: null,
        alsoRelevant: null,
        related: [],
        suggestions: [],
        contextUsed: false,
        consented: ctx.consented === true,
        disclaimer: DISCLAIMER,
      },
      audioBase64: audio,
    });
  }

  const matches = matchIntents(question);
  let answer: KbAnswer | null = matches[0]?.intent.answer(ctx) ?? null;
  const secondary = matches[1] && matches[1].score >= matches[0]!.score - 1 ? matches[1].intent.answer(ctx) : null;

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

  const spokenText = answer.body;
  const outAudio = await synthesiseSpeech(spokenText);

  return json({
    transcript: question,
    response: {
      safety: safety.level === 'none' ? null : safety,
      answer,
      alsoRelevant: !aiAnswer && secondary ? { title: secondary.title, body: secondary.body } : null,
      related,
      suggestions: aiAnswer || matches.length ? [] : SUGGESTIONS,
      contextUsed,
      consented: ctx.consented === true,
      disclaimer: DISCLAIMER,
    },
    audioBase64: outAudio,
  });
});
