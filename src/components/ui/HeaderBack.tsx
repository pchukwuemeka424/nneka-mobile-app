import { StyleSheet, View } from 'react-native';

import { BackButton } from '@/components/ui/PageHeader';
import { Text } from '@/components/ui/Text';
import { brand } from '@/constants/theme';

/** Compact top bar: round back button with an optional centred title. */
export function HeaderBack({ title, onPress }: { title?: string; onPress?: () => void }) {
  return (
    <View style={styles.row}>
      <BackButton onPress={onPress} />
      {title ? (
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
      ) : (
        <View style={styles.flex} />
      )}
      <View style={styles.spacer} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4, minHeight: 44 },
  flex: { flex: 1 },
  title: { flex: 1, textAlign: 'center', fontSize: 16, lineHeight: 21, fontWeight: '800', color: brand.ink },
  spacer: { width: 40 },
});
