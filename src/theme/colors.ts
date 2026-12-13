import { tokens } from '@/theme/tokens';

export type ThemeId = 'light' | 'dark';

export type CuePalette = {
  name: string;
  mode: 'light' | 'dark';
  background: string;
  surface: string;
  surfaceElevated: string;
  surfacePill: string;
  surfacePressed: string;
  textPrimary: string;
  textSecondary: string;
  accentPrimary: string;
  accentSecondary: string;
  ringGlow: string;
  ringSecondary: string;
  orbCore: string;
  borderSubtle: string;
  success: string;
  warning: string;
};

export const themes: Record<ThemeId, CuePalette> = {
  light: {
    name: 'Pure White',
    mode: 'light',
    background: tokens.colors.light.canvas,
    surface: tokens.colors.light.elevated,
    surfaceElevated: tokens.colors.light.elevated,
    surfacePill: tokens.colors.light.pill,
    surfacePressed: tokens.colors.light.pressed,
    textPrimary: tokens.colors.light.primaryText,
    textSecondary: tokens.colors.light.secondaryText,
    accentPrimary: tokens.ai.sapphireCore,
    accentSecondary: tokens.ai.skyRefraction,
    ringGlow: tokens.ai.sapphireCore,
    ringSecondary: tokens.ai.iceHighlight,
    orbCore: tokens.ai.orbMist,
    borderSubtle: tokens.colors.light.hairline,
    success: tokens.colors.light.secondaryText,
    warning: tokens.colors.light.primaryText,
  },
  dark: {
    name: 'OLED Black',
    mode: 'dark',
    background: tokens.colors.dark.canvas,
    surface: tokens.colors.dark.elevated,
    surfaceElevated: tokens.colors.dark.elevated,
    surfacePill: tokens.colors.dark.pill,
    surfacePressed: tokens.colors.dark.pressed,
    textPrimary: tokens.colors.dark.primaryText,
    textSecondary: tokens.colors.dark.secondaryText,
    accentPrimary: tokens.ai.sapphireCore,
    accentSecondary: tokens.ai.skyRefraction,
    ringGlow: tokens.ai.sapphireCore,
    ringSecondary: tokens.ai.iceHighlight,
    orbCore: tokens.ai.orbMist,
    borderSubtle: tokens.colors.dark.hairline,
    success: tokens.colors.dark.secondaryText,
    warning: tokens.colors.dark.primaryText,
  },
};

export const themeIds: ThemeId[] = ['light', 'dark'];
