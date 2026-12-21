import { Text as NativeText, type TextProps as NativeTextProps, type TextStyle } from 'react-native';

import { fontStyle, type Face, type Weight } from '@/constants/fonts';
import type { ThemeColor } from '@/constants/theme';
import { useLanguage } from '@/hooks/use-language';
import { useTheme } from '@/hooks/use-theme';

export interface TextProps extends NativeTextProps {
  size?: number;
  weight?: Weight;
  face?: Face;
  color?: ThemeColor;
}

/** The font for a language, for a TextInput, which cannot be a Text. */
export function useFont(weight: Weight = 400, face: Face = 'body') {
  return fontStyle(useLanguage(), weight, face);
}

/**
 * Every word in the app goes through here (a test checks it), so the brand's
 * fonts, and the rules for languages they do not cover, live in one place.
 * Arabic letters join: spacing them apart or cutting the line short breaks
 * the word, so Arabic gets neither.
 */
export function Text({ size = 15, weight = 400, face = 'body', color = 'text', style, adjustsFontSizeToFit, ...rest }: TextProps) {
  const { colors } = useTheme();
  const language = useLanguage();
  const arabic = language.startsWith('ar');
  const title = face === 'title';
  const base: TextStyle = {
    ...fontStyle(language, weight, face),
    fontSize: size,
    color: colors[color],
    fontVariant: ['tabular-nums'],
    // Arabic keeps its own heights and is never squeezed: its letters join.
    // Text that shrinks to fit keeps its own line height, or it drops in its box.
    ...(arabic || adjustsFontSizeToFit ? null : { lineHeight: Math.round(size * (title ? 1.2 : 1.35)) }),
    ...(title && !arabic ? { letterSpacing: Math.round(size * -0.3) / 10 } : null),
  };
  return (
    <NativeText
      // Large titles are easy to read already; growing them with the phone's text size would push the content away.
      maxFontSizeMultiplier={size >= 26 ? 1.3 : 2}
      adjustsFontSizeToFit={adjustsFontSizeToFit}
      {...rest}
      style={[base, style]}
    />
  );
}
