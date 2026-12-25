import { StyleSheet, View } from 'react-native';

import { Icon, type IconSpec } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { brand, tones } from '@/constants/theme';

export function EmptyState({
  title,
  description,
  icon = { ios: 'sparkles', android: 'auto_awesome' },
}: {
  title: string;
  description?: string;
  icon?: IconSpec;
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.bubble}>
        <Icon name={icon} color={tones.plum.fg} size={26} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.copy}>{description}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: tones.plum.border,
    backgroundColor: brand.white,
  },
  bubble: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: tones.plum.bg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: { fontSize: 16, lineHeight: 21, fontWeight: '800', color: brand.ink, textAlign: 'center' },
  copy: { fontSize: 13.5, lineHeight: 20, color: brand.muted, textAlign: 'center' },
});
