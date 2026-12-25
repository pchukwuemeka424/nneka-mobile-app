import { SymbolView, type SFSymbol } from 'expo-symbols';

/** An SF Symbol on iOS with its Material Symbols equivalent on Android and web. */
export type IconSpec = { ios: SFSymbol; android: string };

export function Icon({ name, color, size = 18 }: { name: IconSpec; color: string; size?: number }) {
  return (
    <SymbolView
      name={{ ios: name.ios, android: name.android as never, web: name.android as never }}
      tintColor={color}
      size={size}
    />
  );
}
