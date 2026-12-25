import { Text as RNText, type TextProps, type TextStyle, type StyleProp } from 'react-native';

import { colors, typography } from '@/constants/theme';

type Variant = keyof typeof typography;

type Props = TextProps & {
  variant?: Variant;
  color?: string;
  style?: StyleProp<TextStyle>;
};

export function Text({
  variant = 'body',
  color = colors.text,
  style,
  ...rest
}: Props) {
  return <RNText style={[typography[variant], { color }, style]} {...rest} />;
}
