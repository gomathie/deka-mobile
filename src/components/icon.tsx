import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { I18nManager } from 'react-native';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export { Ionicons };

/** An arrow or chevron that points the way the language reads: mirrored in Arabic. */
export function DirectionIcon({ name, size = 18, color }: { name: 'chevron-forward' | 'chevron-back' | 'arrow-forward'; size?: number; color: string }) {
  return <Ionicons name={name} size={size} color={color} style={I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : undefined} />;
}
