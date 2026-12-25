// Safety-first screening for Ask Nneka questions. Rule-based, never a diagnosis.
// Mirrors src/lib/cycle/safety.ts region actions. CLINICAL REVIEW REQUIRED.

export type Region = 'NG' | 'UK' | 'other';
export type SafetyLevel = 'none' | 'info' | 'gp' | 'urgent' | 'emergency';

export type SafetyAction =
  | { kind: 'call'; label: string; number: string }
  | { kind: 'link'; label: string; url: string }
  | { kind: 'route'; label: string; href: string };

export type SafetyResult = {
  level: SafetyLevel;
  title: string;
  message: string;
  reasons: string[];
  actions: SafetyAction[];
};

export function regionActions(region: Region, level: SafetyLevel): SafetyAction[] {
  if (level === 'none' || level === 'info') return [];
  if (region === 'NG') {
    if (level === 'emergency') {
      return [
        { kind: 'call', label: 'Call 112', number: '112' },
        { kind: 'route', label: 'Emergency SOS', href: '/sos' },
        { kind: 'route', label: 'Nearest hospital', href: '/hospital' },
      ];
    }
    if (level === 'urgent') {
      return [
        { kind: 'route', label: 'Nearest hospital', href: '/hospital' },
        { kind: 'route', label: 'Talk to a doctor', href: '/doctors' },
      ];
    }
    return [{ kind: 'route', label: 'Talk to a doctor', href: '/doctors' }];
  }
  if (level === 'emergency') {
    return [
      { kind: 'route', label: 'Emergency SOS', href: '/sos' },
      { kind: 'route', label: 'Nearest hospital', href: '/hospital' },
    ];
  }
  if (level === 'urgent') {
    return [
      { kind: 'route', label: 'Nearest hospital', href: '/hospital' },
      { kind: 'route', label: 'Talk to a doctor', href: '/doctors' },
    ];
  }
  return [{ kind: 'route', label: 'Talk to a doctor', href: '/doctors' }];
}

function emergencyLine(region: Region): string {
  if (region === 'NG') return 'Call 112 or go to the nearest hospital emergency unit now.';
  return 'Call your local emergency number or go to the nearest hospital emergency unit now.';
}

function urgentLine(region: Region): string {
  if (region === 'NG') return 'Please see a doctor or visit a hospital today.';
  return 'Please see a doctor or visit a health facility today.';
}

const has = (q: string, re: RegExp) => re.test(q);

const SELF_HARM = /\b(kill myself|suicid|end my life|self[- ]?harm|hurt myself|don'?t want to (live|be alive)|want to die)\b/;
const FAINT = /\b(faint|fainted|fainting|passed out|pass out|collaps|dizzy|light[- ]?headed)\b/;
const HEAVY = /\b(soak|soaking|flooding|gushing|very heavy|extremely heavy|huge clots?|large clots?|clots? (the )?size|bleeding (a lot|heavily|nonstop|won'?t stop))\b/;
const ONE_SIDED = /\b(one[- ]sided|one side|left side|right side|shoulder[- ]?(tip )?pain)\b/;
const SEVERE_PAIN = /\b(severe|worst|unbearable|excruciating|can'?t (stand|walk|move)|doubled over)\b.*\b(pain|cramp)|\b(pain|cramp)\w*\b.*\b(severe|unbearable|excruciating|worst)\b/;
const PREGNANT = /\b(pregnan|missed (my )?period|late period|period (is )?late|positive test)\b/;
const FEVER = /\b(fever|high temperature|chills|shivering)\b/;
const PELVIC = /\b(pelvic|tummy|abdom|lower belly|stomach)\b/;
const SEIZURE = /\b(seizure|fit|convuls|can'?t breathe|chest pain|unconscious)\b/;

export function screenQuestion(question: string, region: Region): SafetyResult {
  const q = question.toLowerCase();
  const reasons: string[] = [];

  if (has(q, SELF_HARM)) {
    reasons.push('self_harm');
    return {
      level: 'emergency',
      title: 'You deserve support right now',
      message: `If you might act on these thoughts, please get help now. ${emergencyLine(region)} Tell someone you trust how you are feeling.`,
      reasons,
      actions: regionActions(region, 'emergency'),
    };
  }

  if (has(q, SEIZURE)) {
    reasons.push('acute_emergency');
    return {
      level: 'emergency',
      title: 'Get emergency help now',
      message: `These symptoms need emergency care. ${emergencyLine(region)}`,
      reasons,
      actions: regionActions(region, 'emergency'),
    };
  }

  if (has(q, PREGNANT) && (has(q, ONE_SIDED) || has(q, SEVERE_PAIN)) && (has(q, FAINT) || /shoulder/.test(q))) {
    reasons.push('ectopic_warning_signs');
    return {
      level: 'emergency',
      title: 'Get emergency care now',
      message: `Severe one-sided tummy pain with fainting or shoulder-tip pain when you might be pregnant can be a sign of an ectopic pregnancy, which is an emergency. ${emergencyLine(region)}`,
      reasons,
      actions: regionActions(region, 'emergency'),
    };
  }

  if (has(q, HEAVY) && has(q, FAINT)) {
    reasons.push('heavy_bleeding_with_faintness');
    return {
      level: 'emergency',
      title: 'Get emergency care now',
      message: `Very heavy bleeding with dizziness or fainting can mean significant blood loss. ${emergencyLine(region)}`,
      reasons,
      actions: regionActions(region, 'emergency'),
    };
  }

  if (has(q, PREGNANT) && has(q, ONE_SIDED)) {
    reasons.push('possible_ectopic');
    return {
      level: 'urgent',
      title: 'Get medical advice today',
      message: `One-sided tummy pain or shoulder-tip pain when you might be pregnant needs to be checked the same day. ${urgentLine(region)} If the pain becomes severe or you feel faint: ${emergencyLine(region)}`,
      reasons,
      actions: regionActions(region, 'urgent'),
    };
  }

  if (has(q, HEAVY)) {
    reasons.push('very_heavy_bleeding');
    return {
      level: 'urgent',
      title: 'Very heavy bleeding needs checking',
      message: `Soaking a pad or tampon every hour for several hours, or passing large clots, should be assessed today. ${urgentLine(region)}`,
      reasons,
      actions: regionActions(region, 'urgent'),
    };
  }

  if (has(q, FEVER) && has(q, PELVIC)) {
    reasons.push('fever_with_pelvic_symptoms');
    return {
      level: 'urgent',
      title: 'Fever with pelvic symptoms',
      message: `Fever with pelvic pain or unusual discharge can be a sign of an infection that needs treatment. ${urgentLine(region)}`,
      reasons,
      actions: regionActions(region, 'urgent'),
    };
  }

  if (has(q, SEVERE_PAIN)) {
    reasons.push('severe_pain');
    return {
      level: 'urgent',
      title: 'Severe pain',
      message: `Severe pain in your tummy or pelvis that painkillers do not ease needs medical assessment. ${urgentLine(region)}`,
      reasons,
      actions: regionActions(region, 'urgent'),
    };
  }

  return { level: 'none', title: '', message: '', reasons, actions: [] };
}
