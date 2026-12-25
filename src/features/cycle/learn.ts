import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { ALL_CYCLE_ARTICLES, type CycleArticle } from '@/content/cycle';
import type { EducationalContent } from '@/types/database';

import { listEducationalContent } from './api';
import { useCycleSnapshot } from './hooks';

const LOCALES = ['en', 'ig', 'yo', 'ha', 'pcm'] as const;
export type ContentLocale = (typeof LOCALES)[number];

export function contentLocale(preferred: string | null | undefined): ContentLocale {
  return (LOCALES as readonly string[]).includes(preferred ?? '') ? (preferred as ContentLocale) : 'en';
}

function referencesFrom(json: unknown): CycleArticle['references'] {
  if (!Array.isArray(json)) return undefined;
  const refs = json.filter(
    (r): r is { label: string; url: string } =>
      !!r && typeof r === 'object' && typeof (r as { label?: unknown }).label === 'string' &&
      typeof (r as { url?: unknown }).url === 'string' && (r as { url: string }).url.startsWith('https://')
  );
  return refs.length ? refs : undefined;
}

export function articleFromRow(row: EducationalContent): CycleArticle {
  return {
    slug: row.slug,
    phase: row.phase ?? null,
    category: row.category,
    title: row.title,
    summary: row.summary,
    body: row.body,
    warningSigns: row.warning_signs ?? undefined,
    references: referencesFrom(row.references_json),
    videoUrl: row.video_url ?? undefined,
    videoDurationSeconds: row.video_duration_seconds ?? undefined,
    locale: row.locale,
    clinicallyReviewed: row.clinically_reviewed,
  };
}

/**
 * Bundled English articles work offline. Database rows add new articles,
 * attach video/references, and replace the copy when a translation exists
 * in the user's language.
 */
export function mergeArticles(
  bundled: CycleArticle[],
  rows: EducationalContent[],
  locale: ContentLocale
): CycleArticle[] {
  const out = new Map<string, CycleArticle>(bundled.map((a) => [a.slug, { ...a, locale: 'en' }]));
  const ordered = [
    ...rows.filter((r) => r.locale === 'en'),
    ...(locale === 'en' ? [] : rows.filter((r) => r.locale === locale)),
  ];
  for (const row of ordered) {
    const existing = out.get(row.slug);
    const fromRow = articleFromRow(row);
    if (!existing) {
      out.set(row.slug, fromRow);
    } else if (row.locale === locale && locale !== 'en') {
      out.set(row.slug, {
        ...fromRow,
        references: fromRow.references ?? existing.references,
        videoUrl: fromRow.videoUrl ?? existing.videoUrl,
        videoDurationSeconds: fromRow.videoDurationSeconds ?? existing.videoDurationSeconds,
      });
    } else {
      out.set(row.slug, {
        ...existing,
        references: existing.references ?? fromRow.references,
        videoUrl: existing.videoUrl ?? fromRow.videoUrl,
        videoDurationSeconds: existing.videoDurationSeconds ?? fromRow.videoDurationSeconds,
      });
    }
  }
  return Array.from(out.values());
}

export function useCycleArticles(): { articles: CycleArticle[]; loading: boolean; locale: ContentLocale } {
  const { data: s } = useCycleSnapshot();
  const locale = contentLocale(s?.prefs?.preferred_language);
  const remote = useQuery({
    queryKey: ['educational_content', locale],
    queryFn: () => listEducationalContent(locale),
    staleTime: 60 * 60 * 1000,
  });
  const articles = useMemo(
    () => mergeArticles(ALL_CYCLE_ARTICLES, remote.data ?? [], locale),
    [remote.data, locale]
  );
  return { articles, loading: remote.isLoading, locale };
}
