import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    primary: '#2563EB',
    primarySoft: '#DBEAFE',
    accent: '#D97706',
    accentSoft: '#FEF3C7',
    background: '#F4F6FB',
    surface: '#FFFFFF',
    surfaceAlt: '#EEF2F7',
    border: '#E2E8F0',
    text: '#0F172A',
    textSecondary: '#64748B',
    success: '#059669',
    successSoft: '#D1FAE5',
    warning: '#D97706',
    warningSoft: '#FEF3C7',
    danger: '#DC2626',
    dangerSoft: '#FEE2E2',
    info: '#0284C7',
    infoSoft: '#E0F2FE',
    tabInactive: '#94A3B8',
    overlay: 'rgba(15, 23, 42, 0.45)',
  },
  dark: {
    primary: '#60A5FA',
    primarySoft: '#1E3A5F',
    accent: '#FBBF24',
    accentSoft: '#78350F',
    background: '#070D18',
    surface: '#0F172A',
    surfaceAlt: '#162033',
    border: '#1E293B',
    text: '#F1F5F9',
    textSecondary: '#94A3B8',
    success: '#34D399',
    successSoft: '#064E3B',
    warning: '#FBBF24',
    warningSoft: '#78350F',
    danger: '#F87171',
    dangerSoft: '#7F1D1D',
    info: '#38BDF8',
    infoSoft: '#0C4A6E',
    tabInactive: '#64748B',
    overlay: 'rgba(0, 0, 0, 0.6)',
  },
} as const;

export type ThemeColors = { [K in keyof typeof Colors.light]: string };
export type ThemeColor = keyof ThemeColors;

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

export const MaxContentWidth = 720;
