import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput as RNTextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';

import { HeaderBack, Text } from '@/components/ui';
import { home as C } from '@/constants/homeDesign';
import { doctorInitials, listBookableDoctors } from '@/features/doctors/api';
import { formatNaira } from '@/lib/format';

const SPECIALTY_FILTERS = ['All', 'OB/GYN', 'Midwife', 'Pediatrician'] as const;
type Filter = (typeof SPECIALTY_FILTERS)[number];

export default function DoctorsScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('All');
  const [query, setQuery] = useState('');

  const { data = [], isLoading, error, refetch } = useQuery({
    queryKey: ['doctors', 'bookable'],
    queryFn: listBookableDoctors,
  });

  const doctors = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.filter((doc) => {
      if (filter !== 'All' && doc.specialty !== filter) return false;
      if (!q) return true;
      return [doc.full_name, doc.specialty, doc.clinic_name, doc.city]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(q));
    });
  }, [data, filter, query]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <HeaderBack title="Doctors" />

        <View>
          <Text style={styles.pageTitle}>Book a doctor</Text>
          <Text style={styles.pageSub}>
            Pick a doctor and a free slot. You pay once the doctor accepts.
          </Text>
          <Pressable
            onPress={() => router.push('/chat')}
            style={({ pressed }) => [styles.messagesLink, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <SymbolView
              name={{ ios: 'bubble.left.and.bubble.right', android: 'chat', web: 'chat' }}
              tintColor={C.purple}
              size={16}
            />
            <Text style={styles.messagesText}>My doctor messages</Text>
          </Pressable>
        </View>

        <View style={styles.searchWrap}>
          <SymbolView
            name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
            tintColor={C.muted}
            size={18}
          />
          <RNTextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by doctor, specialty, or city"
            placeholderTextColor="#98A2B3"
            style={styles.searchInput}
            accessibilityLabel="Search doctors"
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {SPECIALTY_FILTERS.map((item) => {
            const active = item === filter;
            return (
              <Pressable
                key={item}
                onPress={() => setFilter(item)}
                style={[styles.filterChip, active && styles.filterChipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {item}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {isLoading ? (
          <ActivityIndicator color={C.purple} style={styles.loader} />
        ) : error ? (
          <Pressable onPress={() => void refetch()} style={styles.emptyCard} accessibilityRole="button">
            <Text style={styles.emptyTitle}>Could not load doctors</Text>
            <Text style={styles.emptyBody}>Tap to try again.</Text>
          </Pressable>
        ) : doctors.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              {data.length ? 'No doctors match your search' : 'No doctors are taking bookings yet'}
            </Text>
            <Text style={styles.emptyBody}>
              {data.length ? 'Try another specialty or clear your search.' : 'Please check back soon.'}
            </Text>
          </View>
        ) : (
          doctors.map((doc) => (
            <View key={doc.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{doctorInitials(doc.full_name)}</Text>
                </View>
                <View style={styles.flex}>
                  <Text style={styles.docName}>{doc.full_name}</Text>
                  <Text style={styles.docSpec}>
                    {[doc.specialty, doc.city].filter(Boolean).join(' · ')}
                  </Text>
                  {doc.clinic_name ? <Text style={styles.docClinic}>{doc.clinic_name}</Text> : null}
                </View>
                <View style={styles.priceTag}>
                  <Text style={styles.priceText}>{formatNaira(doc.price_kobo)}</Text>
                  <Text style={styles.priceSub}>{doc.slot_minutes} min</Text>
                </View>
              </View>

              {doc.bio ? <Text style={styles.docBio}>{doc.bio}</Text> : null}

              {doc.languages.length ? (
                <View style={styles.langRow}>
                  {doc.languages.map((lang) => (
                    <View key={lang} style={styles.langChip}>
                      <Text style={styles.langText}>{lang}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <Pressable
                onPress={() => router.push(`/doctor/${doc.id}`)}
                style={({ pressed }) => [styles.bookBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`See available times for ${doc.full_name}`}
              >
                <SymbolView
                  name={{ ios: 'calendar.badge.plus', android: 'event', web: 'event' }}
                  tintColor={C.white}
                  size={18}
                />
                <Text style={styles.bookBtnText}>See available times</Text>
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F7EFF2' },
  scroll: { paddingHorizontal: 16, paddingBottom: 36, gap: 14 },
  flex: { flex: 1 },
  pressed: { opacity: 0.9 },
  loader: { marginTop: 24 },

  pageTitle: { color: C.purple, fontSize: 28, lineHeight: 34, fontWeight: '800' },
  pageSub: { color: C.muted, fontSize: 15, lineHeight: 20, marginTop: 2 },
  messagesLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, alignSelf: 'flex-start' },
  messagesText: { color: C.purple, fontSize: 14, fontWeight: '700' },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8DFE5',
    paddingHorizontal: 14,
    minHeight: 48,
  },
  searchInput: { flex: 1, color: C.ink, fontSize: 15, paddingVertical: 10 },

  filterRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.purpleBorder,
    justifyContent: 'center',
  },
  filterChipActive: { backgroundColor: C.purple, borderColor: C.purple },
  filterText: { color: C.purple, fontSize: 14, fontWeight: '700' },
  filterTextActive: { color: C.white },

  card: {
    backgroundColor: C.white,
    borderRadius: 20,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(91,27,65,0.08)',
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: C.purple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: C.white, fontSize: 18, fontWeight: '800' },
  docName: { color: C.ink, fontSize: 17, fontWeight: '800' },
  docSpec: { color: C.purple, fontSize: 14, fontWeight: '700', marginTop: 1 },
  docClinic: { color: C.muted, fontSize: 13, marginTop: 1 },
  docBio: { color: C.ink, fontSize: 14, lineHeight: 20 },
  priceTag: { alignItems: 'flex-end' },
  priceText: { color: '#1E7A3E', fontSize: 16, fontWeight: '800' },
  priceSub: { color: C.muted, fontSize: 12 },

  langRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  langChip: {
    backgroundColor: C.purpleSoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  langText: { color: C.purple, fontSize: 12, fontWeight: '700' },

  bookBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: C.purple,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
  bookBtnText: { color: C.white, fontSize: 15, fontWeight: '800' },

  emptyCard: {
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 18,
    gap: 4,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: C.purpleBorder,
  },
  emptyTitle: { color: C.purple, fontSize: 16, fontWeight: '700' },
  emptyBody: { color: C.muted, fontSize: 14 },
});
