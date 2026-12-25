jest.mock('../api', () => ({ listEducationalContent: jest.fn() }));
jest.mock('../hooks', () => ({ useCycleSnapshot: jest.fn() }));

import type { CycleArticle } from '@/content/cycle';
import type { EducationalContent } from '@/types/database';

import { contentLocale, mergeArticles } from '../learn';

const bundled: CycleArticle[] = [
  { slug: 'period-basics', phase: 'menstrual', category: 'periods', title: 'Period basics', summary: 's', body: 'b', clinicallyReviewed: false },
];

const row = (over: Partial<EducationalContent>): EducationalContent => ({
  id: 'x',
  slug: 'period-basics',
  locale: 'en',
  region: null,
  phase: 'menstrual',
  category: 'periods',
  title: 'DB title',
  summary: 'DB summary',
  body: 'DB body',
  warning_signs: null,
  sort_order: 0,
  clinically_reviewed: false,
  reviewed_by: null,
  reviewed_at: null,
  video_url: null,
  video_duration_seconds: null,
  references_json: [],
  updated_at: '',
  ...over,
});

describe('mergeArticles', () => {
  it('keeps bundled English copy but attaches a database video and references', () => {
    const [a] = mergeArticles(
      bundled,
      [row({ video_url: 'https://example.org/v', video_duration_seconds: 120, references_json: [{ label: 'WHO', url: 'https://www.who.int' }, { label: 'bad', url: 'http://x' }] })],
      'en'
    );
    expect(a).toMatchObject({ title: 'Period basics', videoUrl: 'https://example.org/v', videoDurationSeconds: 120, locale: 'en' });
    expect(a!.references).toEqual([{ label: 'WHO', url: 'https://www.who.int' }]);
  });

  it('uses a translation in the preferred language and ignores other languages', () => {
    const rows = [row({ locale: 'pcm', title: 'Pidgin title' }), row({ locale: 'yo', title: 'Yoruba title' })];
    expect(mergeArticles(bundled, rows, 'pcm')[0]).toMatchObject({ title: 'Pidgin title', locale: 'pcm' });
    expect(mergeArticles(bundled, rows, 'en')[0]).toMatchObject({ title: 'Period basics', locale: 'en' });
  });

  it('adds database-only articles', () => {
    const out = mergeArticles(bundled, [row({ slug: 'new-article', title: 'New' })], 'en');
    expect(out.map((a) => a.slug)).toEqual(['period-basics', 'new-article']);
  });

  it('falls back to English for unknown locales', () => {
    expect(contentLocale('fr')).toBe('en');
    expect(contentLocale(null)).toBe('en');
    expect(contentLocale('ha')).toBe('ha');
  });
});
