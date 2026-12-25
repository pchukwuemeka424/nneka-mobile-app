import { useState } from 'react';
import { View } from 'react-native';

import { Chip, CycleHeader, Disclaimer, InsightCard, NavRow, Panel, SectionTitle, cycleStyles } from '@/components/cycle/CycleUI';
import { useRouter } from 'expo-router';

import { HeroBanner, Screen, TextInput } from '@/components/ui';
import { LEARN_CATEGORIES } from '@/content/cycle';
import { PHASE_META } from '@/content/cycle/phases';
import { useCycleArticles } from '@/features/cycle/learn';
import type { CyclePhase } from '@/lib/cycle/engine';

export default function LearnIndexScreen() {
  const router = useRouter();
  const { articles } = useCycleArticles();
  const [videosOnly, setVideosOnly] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const [phase, setPhase] = useState<CyclePhase | null>(null);
  const [q, setQ] = useState('');

  const filtered = articles.filter((a) => {
    if (category && a.category !== category) return false;
    if (phase && a.phase !== phase) return false;
    if (videosOnly && !a.videoUrl) return false;
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      return a.title.toLowerCase().includes(needle) || a.summary.toLowerCase().includes(needle);
    }
    return true;
  });
  const usedCategories = new Set(articles.map((a) => a.category));

  return (
    <Screen contentStyle={cycleStyles.content}>
      <CycleHeader title="Learn" showBack={false} />
      <HeroBanner
        eyebrow="Learning centre"
        title={`${articles.length} practical guides`}
        subtitle="Clear, practical guides to your cycle and wellbeing."
        icon={{ ios: 'book.fill', android: 'menu_book' }}
      />

      <Panel>
        <NavRow title="Your Body This Week" subtitle="Hormones, food, movement" href="/cycle/body-week" icon="figure.mind.and.body" androidIcon="self_improvement" />
        <NavRow title="Nutrition & fitness" subtitle="Phase-based coach" href="/cycle/coach" icon="leaf" androidIcon="eco" />
        <NavRow title="Ask Nneka" subtitle="Answers to your cycle questions" href="/cycle/ask" icon="bubble.left.and.text.bubble.right" androidIcon="forum" last />
      </Panel>

      <SectionTitle icon={{ ios: 'book.fill', android: 'menu_book' }} tone="plum">Learning centre</SectionTitle>
      <TextInput placeholder="Search articles" value={q} onChangeText={setQ} accessibilityLabel="Search articles" />

      {articles.some((a) => a.videoUrl) ? (
        <View style={cycleStyles.wrap}>
          <Chip label="Videos" selected={videosOnly} onPress={() => setVideosOnly(!videosOnly)} />
        </View>
      ) : null}

      <SectionTitle icon={{ ios: 'circle.hexagongrid.fill', android: 'donut_large' }} tone="rose">By phase</SectionTitle>
      <View style={cycleStyles.wrap}>
        {(Object.keys(PHASE_META) as CyclePhase[]).map((p) => (
          <Chip key={p} label={PHASE_META[p].name} selected={phase === p} onPress={() => setPhase(phase === p ? null : p)} />
        ))}
      </View>
      <SectionTitle icon={{ ios: 'square.grid.2x2.fill', android: 'category' }} tone="teal">By topic</SectionTitle>
      <View style={cycleStyles.wrap}>
        {LEARN_CATEGORIES.filter((c) => usedCategories.has(c.id)).map((c) => (
          <Chip key={c.id} label={c.title} selected={category === c.id} onPress={() => setCategory(category === c.id ? null : c.id)} />
        ))}
      </View>

      <SectionTitle>{`${filtered.length} article${filtered.length === 1 ? '' : 's'}`}</SectionTitle>
      {filtered.map((a) => (
        <InsightCard
          key={a.slug}
          title={a.title}
          body={a.summary}
          icon={a.videoUrl ? 'play.rectangle' : 'book'}
          androidIcon={a.videoUrl ? 'smart_display' : 'menu_book'}
          onPress={() => router.push(`/cycle/learn/${a.slug}`)}
        />
      ))}
      <Disclaimer>General health information, not a diagnosis. Speak to a health professional about your situation.</Disclaimer>
    </Screen>
  );
}
