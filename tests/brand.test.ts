import fs from 'node:fs';
import path from 'node:path';

import { FONT_FILES } from '../src/constants/fonts';
import { Colors } from '../src/constants/theme';
import type { ThemeColor } from '../src/constants/theme';

// Why: the owner approved these colours (protected decision "Brand colours"),
// and staff read the app in sunlight. 4.5 to 1 is the WCAG 2.2 AA minimum for
// text; white on amber would be about 2 to 1.
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const PAIRS: [ThemeColor, ThemeColor[]][] = [
  ['text', ['background', 'surface', 'border']],
  ['textSecondary', ['background', 'surface', 'border']],
  ['danger', ['background', 'surface']],
  ['onHeader', ['header', 'headerControl', 'countBadge']],
  ['onHeaderSoft', ['header', 'headerControl']],
  ['onAccent', ['accent']],
  // Counts on a tile: amber is allowed as text only on the dark colours.
  ['accent', ['header', 'headerControl', 'countBadge']],
  ['onTint', ['sand', 'waiting', 'neutral', 'problem', 'good']],
  ['onProblem', ['problem']],
];

describe.each(['light', 'dark'] as const)('%s colours', scheme => {
  it.each(PAIRS.flatMap(([fg, bgs]) => bgs.map(bg => [fg, bg] as const)))('%s on %s can be read', (fg, bg) => {
    expect(contrast(Colors[scheme][fg], Colors[scheme][bg])).toBeGreaterThanOrEqual(4.5);
  });
});

it('keeps the brand colours the owner approved', () => {
  expect(Colors.light).toMatchObject({ header: '#1F2933', accent: '#FF9F1C', onAccent: '#1F2933', sand: '#E6E2DA', background: '#F3F0EA' });
  expect(Colors.dark).toMatchObject({ accent: '#FF9F1C', onAccent: '#1F2933', background: '#151B21' });
});

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? sources(full) : /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

// Why: the brand font, Arabic's own font and the line heights are chosen in one
// component. A plain Text would quietly show the phone's font instead.
it('writes every word through the one text component', () => {
  const offenders = sources('src')
    .filter(file => path.basename(file) !== 'text.tsx')
    .filter(file => [...fs.readFileSync(file, 'utf8').matchAll(/import\s*\{([^}]*)\}\s*from\s*'react-native'/g)]
      .some(([, names]) => names.split(',').some(name => name.trim() === 'Text')));
  expect(offenders).toEqual([]);
});

// The logo's own letter font may not be shipped (lead, 2026-12-19 12:20): the
// letters are drawn as shapes.
it('ships only the open fonts, with their licences', () => {
  const files = fs.readdirSync('assets/fonts');
  expect(files.filter(name => /ethnocentric/i.test(name))).toEqual([]);
  expect(files.filter(name => /\.ttf$/.test(name))).toHaveLength(Object.keys(FONT_FILES).length);
  expect(files.filter(name => /OFL|LICEN/i.test(name)).length).toBeGreaterThanOrEqual(2);
});
