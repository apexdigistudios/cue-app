/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { useCueTheme } from '@/theme/ThemeProvider';

export function useTheme() {
  const { theme } = useCueTheme();
  return {
    text: theme.textPrimary,
    background: theme.background,
    backgroundElement: theme.surfaceElevated,
    backgroundSelected: theme.surfacePill,
    textSecondary: theme.textSecondary,
  };
}
