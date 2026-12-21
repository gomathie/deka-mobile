import type { ThemeColor } from '@/constants/theme';

export type Placed<T> = { item: T; tall: boolean; look: { bg: ThemeColor; fg: ThemeColor; icon: ThemeColor } };

const DARK = { bg: 'header', fg: 'onHeader', icon: 'accent' } as const;
const SAND = { bg: 'sand', fg: 'onTint', icon: 'onTint' } as const;
const NEUTRAL = { bg: 'neutral', fg: 'onTint', icon: 'onTint' } as const;
const PLAIN = { bg: 'surface', fg: 'text', icon: 'text' } as const;
const LOOKS = [DARK, SAND, PLAIN, PLAIN, NEUTRAL, PLAIN, PLAIN, SAND, PLAIN];

/**
 * Where each tile of "Your work" goes: two columns, each tile under the
 * shorter one, the first and the fifth twice as tall. People see between one
 * and ten areas, so the pattern must close without a hole for every number:
 * a last tile that would stand alone goes across both columns.
 */
export function placeTiles<T>(items: T[]): { left: Placed<T>[]; right: Placed<T>[]; wide?: Placed<T> } {
  const columns: [Placed<T>[], Placed<T>[]] = [[], []];
  const heights = [0, 0];
  let wide: Placed<T> | undefined;
  items.forEach((item, i) => {
    const tall = (i === 0 && items.length >= 3) || (i === 4 && items.length >= 6);
    const placed = { item, tall, look: LOOKS[i % LOOKS.length] };
    if (i === items.length - 1 && heights[0] === heights[1]) {
      wide = { ...placed, tall: false };
      return;
    }
    const column = heights[0] <= heights[1] ? 0 : 1;
    columns[column].push(placed);
    heights[column] += tall ? 2 : 1;
  });
  return { left: columns[0], right: columns[1], wide };
}
