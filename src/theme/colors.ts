import { tokens } from '@/theme/tokens';

export type ResolvedThemeId = 'light' | 'dark';
export type ThemeId = ResolvedThemeId | 'system';

export type CuePalette = {
  name: string;
  mode: ResolvedThemeId;
  bgCanvas: string;
  bgElevated: string;
  bgSecondary: string;
  bgPressed: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  surfacePill: string;
  surfacePressed: string;
  textPrimary: string;
  textSecondary: string;
  textPlaceholder: string;
  borderHairline: string;
  contrastButtonBg: string;
  contrastButtonIcon: string;
  ai: typeof tokens.ai;
  accentPrimary: string;
  accentSecondary: string;
  ringGlow: string;
  ringSecondary: string;
  orbCore: string;
  borderSubtle: string;
  success: string;
  warning: string;
};

export const themes: Record<ResolvedThemeId, CuePalette> = {
  light: {
    name: 'Pure White',
    mode: 'light',
    bgCanvas: tokens.colors.light.canvas,
    bgElevated: tokens.colors.light.elevated,
    bgSecondary: tokens.colors.light.pill,
    bgPressed: tokens.colors.light.pressed,
    background: tokens.colors.light.canvas,
    surface: tokens.colors.light.elevated,
    surfaceElevated: tokens.colors.light.elevated,
    surfacePill: tokens.colors.light.pill,
    surfacePressed: tokens.colors.light.pressed,
    textPrimary: tokens.colors.light.primaryText,
    textSecondary: tokens.colors.light.secondaryText,
    textPlaceholder: tokens.colors.light.placeholderText,
    borderHairline: tokens.colors.light.hairline,
    contrastButtonBg: tokens.colors.light.contrastButtonBg,
    contrastButtonIcon: tokens.colors.light.contrastButtonIcon,
    ai: tokens.ai,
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
    bgCanvas: tokens.colors.dark.canvas,
    bgElevated: tokens.colors.dark.elevated,
    bgSecondary: tokens.colors.dark.pill,
    bgPressed: tokens.colors.dark.pressed,
    background: tokens.colors.dark.canvas,
    surface: tokens.colors.dark.elevated,
    surfaceElevated: tokens.colors.dark.elevated,
    surfacePill: tokens.colors.dark.pill,
    surfacePressed: tokens.colors.dark.pressed,
    textPrimary: tokens.colors.dark.primaryText,
    textSecondary: tokens.colors.dark.secondaryText,
    textPlaceholder: tokens.colors.dark.placeholderText,
    borderHairline: tokens.colors.dark.hairline,
    contrastButtonBg: tokens.colors.dark.contrastButtonBg,
    contrastButtonIcon: tokens.colors.dark.contrastButtonIcon,
    ai: tokens.ai,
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

export const themeIds: ThemeId[] = ['dark', 'light', 'system'];
