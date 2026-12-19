import type { TextStyle } from 'react-native';

export type Weight = 400 | 500 | 600;
/** 'title' is DM Sans, for titles and large amounts; 'body' is Inter, for everything else. */
export type Face = 'body' | 'title';

/**
 * The font files, each weight under its own name: on Android below version 10
 * only one file per family name is loaded, so the weights cannot share one.
 * Both fonts are under the SIL Open Font Licence (assets/fonts/*-LICENSE.txt).
 */
export const FONT_FILES = {
  'Inter-400': require('../../assets/fonts/Inter_400Regular.ttf'),
  'Inter-500': require('../../assets/fonts/Inter_500Medium.ttf'),
  'Inter-600': require('../../assets/fonts/Inter_600SemiBold.ttf'),
  'DMSans-500': require('../../assets/fonts/DMSans_500Medium.ttf'),
  'DMSans-600': require('../../assets/fonts/DMSans_600SemiBold.ttf'),
};

type FontStyle = Pick<TextStyle, 'fontFamily' | 'fontWeight'>;

/**
 * The font for a language. Neither font has Arabic letters, so Arabic uses
 * the phone's own font; DM Sans has no Cyrillic, so Russian titles use Inter.
 * A named font never comes with fontWeight: the phone would fake the bold.
 */
export function fontStyle(language: string, weight: Weight, face: Face = 'body'): FontStyle {
  if (language.startsWith('ar')) return { fontWeight: `${weight}` };
  if (face === 'title' && !language.startsWith('ru')) return { fontFamily: weight === 600 ? 'DMSans-600' : 'DMSans-500' };
  return { fontFamily: `Inter-${weight}` };
}
