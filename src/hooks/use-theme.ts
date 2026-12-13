/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { Colors } from '@/constants/theme';
import { useCueTheme } from '@/theme/ThemeProvider';

export function useTheme() {
  const { themeId } = useCueTheme();
  return Colors[themeId];
}
