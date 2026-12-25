/**
 * Educational developmental milestones, birth to 5 years.
 * Paraphrased from CDC "Learn the Signs. Act Early." (2022) checklists — most children
 * (75%+) can do these by the stated age.
 * CLINICAL REVIEW REQUIRED.
 */

export type MilestoneDomain = 'social' | 'language' | 'thinking' | 'movement';

export type Milestone = {
  key: string;
  domain: MilestoneDomain;
  label: string;
};

export type MilestoneBand = {
  months: number;
  label: string;
  milestones: Milestone[];
  playIdeas: string[];
  clinicallyReviewed: false;
};

export const MILESTONE_DOMAIN_LABEL: Record<MilestoneDomain, string> = {
  social: 'Social & feelings',
  language: 'Talking & understanding',
  thinking: 'Learning & thinking',
  movement: 'Movement',
};

export const ACT_EARLY_NOTE =
  'Every child grows at their own pace. If your child is not doing some of these, has lost skills they once had, or you are worried, tell your clinic or doctor — getting help early makes a difference.';

type Raw = [MilestoneDomain, string];

function band(months: number, label: string, items: Raw[], playIdeas: string[]): MilestoneBand {
  return {
    months,
    label,
    playIdeas,
    clinicallyReviewed: false,
    milestones: items.map(([domain, text], i) => ({ key: `m${months}:${i}`, domain, label: text })),
  };
}

export const MILESTONE_BANDS: MilestoneBand[] = [
  band(
    2,
    '2 months',
    [
      ['social', 'Calms down when spoken to or picked up'],
      ['social', 'Smiles when you talk to or smile at them'],
      ['language', 'Makes sounds other than crying'],
      ['language', 'Reacts to loud sounds'],
      ['thinking', 'Watches you as you move'],
      ['movement', 'Holds head up when on tummy'],
      ['movement', 'Moves both arms and both legs'],
    ],
    ['Talk and sing during feeds and nappy changes', 'Short tummy time while awake and watched']
  ),
  band(
    4,
    '4 months',
    [
      ['social', 'Smiles on their own to get your attention'],
      ['social', 'Chuckles when you try to make them laugh'],
      ['language', 'Makes sounds back when you talk'],
      ['language', 'Turns head towards your voice'],
      ['thinking', 'Looks at their hands with interest'],
      ['movement', 'Holds head steady without support when held'],
      ['movement', 'Brings hands to mouth'],
      ['movement', 'Pushes up onto elbows on tummy'],
    ],
    ['Copy their sounds back to them', 'Let them reach for safe rattles']
  ),
  band(
    6,
    '6 months',
    [
      ['social', 'Knows familiar people'],
      ['social', 'Laughs'],
      ['language', 'Takes turns making sounds with you'],
      ['language', 'Squeals and blows "raspberries"'],
      ['thinking', 'Puts things in mouth to explore them'],
      ['thinking', 'Reaches to grab a toy they want'],
      ['movement', 'Rolls from tummy to back'],
      ['movement', 'Leans on hands to support themselves when sitting'],
    ],
    ['Play peek-a-boo', 'Read picture books together and name what you see']
  ),
  band(
    9,
    '9 months',
    [
      ['social', 'Is shy or clingy around strangers'],
      ['social', 'Reacts when you leave'],
      ['language', 'Makes sounds like "mamama" and "bababa"'],
      ['language', 'Lifts arms up to be picked up'],
      ['thinking', 'Looks for objects dropped out of sight'],
      ['thinking', 'Bangs two things together'],
      ['movement', 'Sits without support'],
      ['movement', 'Moves things from one hand to the other'],
    ],
    ['Hide a toy under a cloth and let them find it', 'Give safe pots and spoons to bang']
  ),
  band(
    12,
    '1 year',
    [
      ['social', 'Plays games with you, like pat-a-cake'],
      ['language', 'Waves "bye-bye"'],
      ['language', 'Calls a parent "mama", "dada" or another special name'],
      ['language', 'Understands "no"'],
      ['thinking', 'Puts something in a container'],
      ['thinking', 'Looks for things they see you hide'],
      ['movement', 'Pulls up to stand'],
      ['movement', 'Walks holding on to furniture'],
      ['movement', 'Picks things up between thumb and pointer finger'],
    ],
    ['Name everyday things as you use them', 'Sing action songs with clapping']
  ),
  band(
    18,
    '18 months',
    [
      ['social', 'Moves away from you but looks back to check you are close'],
      ['social', 'Points to show you something interesting'],
      ['language', 'Tries to say three or more words besides "mama" or "dada"'],
      ['language', 'Follows one-step directions without gestures'],
      ['thinking', 'Copies you doing chores, like sweeping'],
      ['movement', 'Walks without holding on'],
      ['movement', 'Scribbles'],
      ['movement', 'Feeds themselves with fingers and tries a spoon'],
    ],
    ['Let them help with simple chores', 'Give crayons and paper to scribble']
  ),
  band(
    24,
    '2 years',
    [
      ['social', 'Notices when others are hurt or upset'],
      ['language', 'Points to things in a book when you ask'],
      ['language', 'Says at least two words together, like "more milk"'],
      ['language', 'Points to at least two body parts'],
      ['thinking', 'Plays with more than one toy at the same time'],
      ['movement', 'Kicks a ball'],
      ['movement', 'Runs'],
      ['movement', 'Eats with a spoon'],
    ],
    ['Ask simple questions while reading', 'Play outside with a ball']
  ),
  band(
    36,
    '3 years',
    [
      ['social', 'Calms down within 10 minutes after you leave'],
      ['social', 'Notices other children and joins them to play'],
      ['language', 'Has back-and-forth conversations with you'],
      ['language', 'Asks "who", "what", "where" or "why" questions'],
      ['language', 'Says their first name when asked'],
      ['thinking', 'Draws a circle when you show them how'],
      ['movement', 'Strings large beads or pasta together'],
      ['movement', 'Uses a fork'],
    ],
    ['Let them choose between two outfits', 'Tell stories and let them finish the sentence']
  ),
  band(
    48,
    '4 years',
    [
      ['social', 'Pretends to be something else during play'],
      ['social', 'Comforts others who are hurt or sad'],
      ['language', 'Says sentences with four or more words'],
      ['language', 'Talks about at least one thing that happened in their day'],
      ['thinking', 'Names a few colours'],
      ['thinking', 'Draws a person with three or more body parts'],
      ['movement', 'Catches a large ball most of the time'],
      ['movement', 'Unbuttons some buttons'],
    ],
    ['Play simple counting and colour games', 'Give small jobs, like setting out spoons']
  ),
  band(
    60,
    '5 years',
    [
      ['social', 'Follows rules or takes turns when playing with other children'],
      ['social', 'Does simple chores at home'],
      ['language', 'Tells a story with at least two events'],
      ['language', 'Keeps a conversation going with more than three back-and-forth exchanges'],
      ['thinking', 'Counts to 10'],
      ['thinking', 'Writes some letters in their name'],
      ['movement', 'Buttons some buttons'],
      ['movement', 'Hops on one foot'],
    ],
    ['Read together every day', 'Practise writing their name']
  ),
];

/** The band the child is working towards: the first band at or above their age. */
export function milestoneBandForAge(ageMonths: number): MilestoneBand {
  return (
    MILESTONE_BANDS.find((b) => ageMonths <= b.months) ??
    MILESTONE_BANDS[MILESTONE_BANDS.length - 1]
  );
}
