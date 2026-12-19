// The DEKA brand, approved by the owner on 2026-12-19 (protected decision
// "Brand colours", AGENTS.md). Mockup: docs/mockups/release-one-brand.html.
// Charcoal, amber, sand and cream are the website's own colours; the green,
// pink and red for states are derived from them for the app.
//
// Two rules a screen must not break:
// - Amber carries charcoal words, never white (white on amber is 2.1 to 1),
//   and amber is never small text or an icon on cream or white.
// - The "waiting" tint means a status. A quiet tile uses sand.
export const Colors = {
  light: {
    header: '#1F2933',
    headerControl: '#33414D',
    onHeader: '#FFFFFF',
    onHeaderSoft: '#BDB9B0',
    accent: '#FF9F1C',
    onAccent: '#1F2933',
    background: '#F3F0EA',
    surface: '#FFFFFF',
    text: '#1F2933',
    textSecondary: '#56626E',
    border: '#E6E2DA',
    onTint: '#1F2933',
    sand: '#E6E2DA',
    waiting: '#FFDDA8',
    neutral: '#D6CEC2',
    problem: '#F7CDC5',
    onProblem: '#6E1A10',
    good: '#CBE5D2',
    danger: '#A32A1C',
    countBadge: '#1F2933',
    overlay: 'rgba(21, 27, 33, 0.6)',
  },
  dark: {
    header: '#2A3641',
    headerControl: '#3A4754',
    onHeader: '#FFFFFF',
    onHeaderSoft: '#BDB9B0',
    accent: '#FF9F1C',
    onAccent: '#1F2933',
    background: '#151B21',
    surface: '#202A34',
    text: '#F0EDE7',
    textSecondary: '#AFACA3',
    border: '#33404C',
    onTint: '#1F2933',
    sand: '#CFCAC0',
    waiting: '#F2C98C',
    neutral: '#BDB4A6',
    problem: '#EBB5AB',
    onProblem: '#6E1A10',
    good: '#A9D3B5',
    danger: '#F0A79C',
    countBadge: '#0F151A',
    overlay: 'rgba(21, 27, 33, 0.6)',
  },
} as const;

export type ThemeColors = { [K in keyof typeof Colors.light]: string };
export type ThemeColor = keyof ThemeColors;

export const Spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Corner sizes: a field, a button, a card, a large card, the header. */
export const Radius = { field: 20, button: 22, card: 24, large: 28, header: 34, sheet: 36 } as const;

/** Big enough for a thumb, or a gloved finger on the factory floor. */
export const TouchTarget = 48;

export const MaxContentWidth = 720;
