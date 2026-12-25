import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import { Body, CycleHeader, Disclaimer, ErrorText, InsightCard, Panel, SectionTitle, cycleStyles } from '@/components/cycle/CycleUI';
import { PhaseBadge } from '@/components/cycle/Pickers';
import { Button, LoadingState, Screen, Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import type { CycleArticle } from '@/content/cycle';
import { useCycleArticles } from '@/features/cycle/learn';

function useArticle(slug: string): { article: CycleArticle | undefined; loading: boolean } {
  const { articles, loading } = useCycleArticles();
  const article = articles.find((a) => a.slug === slug);
  return { article, loading: loading && !article };
}

export default function ArticleScreen() {
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { articles } = useCycleArticles();
  const { article, loading } = useArticle(slug ?? '');

  if (loading) {
    return (
      <Screen>
        <CycleHeader title="Article" />
        <LoadingState />
      </Screen>
    );
  }
  if (!article) {
    return (
      <Screen contentStyle={cycleStyles.content}>
        <CycleHeader title="Article" />
        <ErrorText message="We could not find that article." />
        <Button title="Browse the learning centre" onPress={() => router.replace('/cycle/learn')} />
      </Screen>
    );
  }

  const related = articles.filter(
    (a) => a.slug !== article.slug && (a.category === article.category || (article.phase && a.phase === article.phase))
  ).slice(0, 3);

  return (
    <Screen contentStyle={cycleStyles.content}>
      <CycleHeader title={article.title} subtitle={article.summary} />
      {article.phase ? <PhaseBadge phase={article.phase} /> : null}

      {article.videoUrl ? (
        <Button
          title={`Watch video${article.videoDurationSeconds ? ` · ${Math.max(1, Math.round(article.videoDurationSeconds / 60))} min` : ''}`}
          onPress={() => void WebBrowser.openBrowserAsync(article.videoUrl!)}
        />
      ) : null}

      <Panel>
        {article.body.split(/\n{2,}/).map((para, i) => (
          <Body key={i} style={{ color: C.ink, fontSize: 15, lineHeight: 23 }}>
            {para}
          </Body>
        ))}
      </Panel>

      {article.warningSigns ? (
        <Panel tone="blush">
          <Text style={{ fontSize: 15, fontWeight: '700', color: C.burgundy }}>When to get help</Text>
          <Body>{article.warningSigns}</Body>
        </Panel>
      ) : null}

      {article.references?.length ? (
        <View style={{ gap: 6 }}>
          <SectionTitle icon={{ ios: 'doc.text.fill', android: 'description' }} tone="neutral">Sources</SectionTitle>
          {article.references.map((r) => (
            <Button key={r.url} title={r.label} variant="ghost" onPress={() => void WebBrowser.openBrowserAsync(r.url)} />
          ))}
        </View>
      ) : null}

      {related.length ? (
        <>
          <SectionTitle icon={{ ios: 'link', android: 'link' }} tone="neutral">Related</SectionTitle>
          {related.map((a) => (
            <InsightCard key={a.slug} title={a.title} body={a.summary} onPress={() => router.push(`/cycle/learn/${a.slug}`)} />
          ))}
        </>
      ) : null}

      <Disclaimer>
        Not a diagnosis. Speak to a health professional about your situation.
      </Disclaimer>
    </Screen>
  );
}
