import '@/global.css';

import { Platform } from 'react-native';

// Palette from the approved mockup (docs/mockups/release-one.html, screens
// 01-05, approved by the lead for the owner on 2026-12-18): deep green,
// calm cards, a dark figure card. Dark mode keeps the same hues.
export const Colors = {
  light: {
    primary: '#167966',
    primarySoft: '#DFF3EB',
    onPrimary: '#FFFFFF',
    accent: '#955D18',
    accentSoft: '#FFF0D7',
    background: '#F4F7F5',
    surface: '#FFFFFF',
    surfaceAlt: '#EEF4F1',
    border: '#E2ECE7',
    text: '#142F38',
    textSecondary: '#5F7572',
    textMuted: '#80928E',
    success: '#157966',
    successSoft: '#E2F4EA',
    warning: '#955D18',
    warningSoft: '#FFF0D7',
    danger: '#9A443F',
    dangerSoft: '#FCE9E7',
    info: '#2F6481',
    infoSoft: '#E3EEF5',
    ink: '#123440',
    onInk: '#FFFFFF',
    onInkSecondary: '#B4D1C9',
    tabInactive: '#80918E',
    overlay: 'rgba(20, 47, 56, 0.45)',
  },
  dark: {
    primary: '#5FD0B5',
    primarySoft: '#16403A',
    onPrimary: '#06201B',
    accent: '#F0B964',
    accentSoft: '#4A3413',
    background: '#0C1A1D',
    surface: '#132529',
    surfaceAlt: '#1A3035',
    border: '#24393E',
    text: '#E8F1EE',
    textSecondary: '#9DB5AF',
    textMuted: '#7D948F',
    success: '#5FD0B5',
    successSoft: '#16403A',
    warning: '#F0B964',
    warningSoft: '#4A3413',
    danger: '#F09A92',
    dangerSoft: '#4D2320',
    info: '#8CC4E6',
    infoSoft: '#1B3746',
    ink: '#0F2E38',
    onInk: '#FFFFFF',
    onInkSecondary: '#A9C9C0',
    tabInactive: '#6F8783',
    overlay: 'rgba(0, 0, 0, 0.6)',
  },
} as const;

export type ThemeColors = { [K in keyof typeof Colors.light]: string };
export type ThemeColor = keyof ThemeColors;

/** The approved hero card (today's sales): a green gradient. */
export const HeroGradient = 'linear-gradient(145deg, #103E3D, #197A69)';

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999,
} as const;

/** Big enough for a thumb, or a gloved finger on the factory floor. */
export const TouchTarget = 48;

export const MaxContentWidth = 720;
