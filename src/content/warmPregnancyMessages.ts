/**
 * Warm encouraging messages for pregnant mothers.
 * EDITORIAL & CLINICAL REVIEW REQUIRED before release.
 */

export type WarmPregnancyMessage = {
  title: string;
  body: string;
};

export const WARM_PREGNANCY_MESSAGES: readonly WarmPregnancyMessage[] = [
  {
    title: 'You are doing wonderfully, mama',
    body: 'Growing a baby takes quiet strength every single day. Take a slow breath and drink a glass of water.',
  },
  {
    title: 'A gentle reminder for you today',
    body: 'Your body is doing extraordinary work right now. Give yourself permission to rest when you need to.',
  },
  {
    title: 'Proud of you today',
    body: 'Every meal, every glass of water, and every moment of rest is a gift to you and your baby.',
  },
  {
    title: 'Take a soft moment for yourself',
    body: 'Put your feet up for a few minutes if you can. You do not have to carry everything alone today.',
  },
  {
    title: 'Sending warmth your way, mama',
    body: 'Some days feel light and some feel heavy — both are normal. You are showing up, and that is enough.',
  },
  {
    title: 'One day at a time',
    body: 'You are closer to meeting your little one than you were yesterday. Celebrate the small wins today.',
  },
  {
    title: 'Check in with your comfort',
    body: 'Stretch your shoulders, sip some water, and speak kindly to yourself today. You deserve care too.',
  },
  {
    title: 'You are stronger than you know',
    body: 'Pregnancy asks a lot of your heart and body. Remember that asking for help is a sign of wisdom.',
  },
  {
    title: 'A little encouragement for your journey',
    body: 'Your baby hears your voice and feels your calm. Take a quiet moment to place a hand on your belly.',
  },
  {
    title: 'Rest is productive too',
    body: 'Even when you are sitting still, your body is busy nurturing new life. Rest without guilt today.',
  },
  {
    title: 'Thinking of you today, mama',
    body: 'Nourish yourself with something good to eat and keep your clinic questions handy for your next visit.',
  },
  {
    title: 'Grace for every stage',
    body: 'Every pregnancy is unique. Trust your instincts and reach out to your care team whenever something feels off.',
  },
  {
    title: 'You are never alone on this path',
    body: 'Lean on the people who love you, and open Nneka anytime you want guidance or reassurance.',
  },
  {
    title: 'Celebrate your body today',
    body: 'From tiny kicks to steady growth, your body is writing a beautiful story. Be gentle with yourself.',
  },
];

export function getWarmPregnancyMessage(dayIndex: number): WarmPregnancyMessage {
  const safeIndex = Math.abs(Math.floor(dayIndex)) % WARM_PREGNANCY_MESSAGES.length;
  return WARM_PREGNANCY_MESSAGES[safeIndex]!;
}
