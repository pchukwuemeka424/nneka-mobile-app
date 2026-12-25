/** Default checklists for birth preparedness — educational, not clinical orders. */

export type ChecklistItem = { id: string; label: string; done: boolean };

export const DEFAULT_BAG_CHECKLIST: ChecklistItem[] = [
  { id: 'clothes_mother', label: 'Clothes for mother (2–3 sets)', done: false },
  { id: 'clothes_baby', label: 'Baby clothes, wrappers, hats', done: false },
  { id: 'pads', label: 'Sanitary pads / maternity pads', done: false },
  { id: 'toiletries', label: 'Soap, toothbrush, towel', done: false },
  { id: 'snacks_water', label: 'Snacks and clean water bottle', done: false },
  { id: 'phone_charger', label: 'Phone + charger', done: false },
];

export const DEFAULT_DOCS_CHECKLIST: ChecklistItem[] = [
  { id: 'anc_card', label: 'Antenatal Care card / pregnancy notes', done: false },
  { id: 'id', label: 'Mother ID / hospital card', done: false },
  { id: 'labs', label: 'Lab results / ultrasound reports', done: false },
  { id: 'cash', label: 'Cash / transfer for transport & fees', done: false },
  { id: 'escort_phone', label: 'Escort phone number written down', done: false },
];
