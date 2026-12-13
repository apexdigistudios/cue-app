import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';

import { PressableCard } from '@/components/PressableCard';
import { themes, themeIds, type ThemeId } from '@/theme/colors';
import { typography } from '@/theme/typography';

type ThemePickerProps = {
  selectedTheme: ThemeId;
  onSelect: (themeId: ThemeId) => void;
  compact?: boolean;
};

export function ThemePicker({ selectedTheme, onSelect, compact = false }: ThemePickerProps) {
  const systemColorScheme = useColorScheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.list}>
      {themeIds.map((themeId) => {
        const palette = themes[
          themeId === 'system'
            ? systemColorScheme === 'light'
              ? 'light'
              : 'dark'
            : themeId
        ];
        const label = themeId === 'system' ? 'System' : palette.name;
        const selected = selectedTheme === themeId;
        return (
          <PressableCard
            key={themeId}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`Choose ${label} theme`}
            onPress={() => onSelect(themeId)}
            style={styles.cardOuter}>
            <View
              style={[
                styles.card,
                compact && styles.compactCard,
                {
                  backgroundColor: palette.surface,
                  borderColor: selected ? palette.textPrimary : palette.borderSubtle,
                },
              ]}>
              <View
                style={[
                  styles.swatches,
                  { backgroundColor: palette.background, borderColor: palette.borderSubtle },
                ]}>
                <View style={[styles.swatchDot, { backgroundColor: palette.textPrimary }]} />
                <View style={[styles.swatchDot, { backgroundColor: palette.surface }]} />
                <View style={[styles.swatchDot, { backgroundColor: palette.accentPrimary }]} />
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.name,
                  compact && styles.compactName,
                  { color: palette.textPrimary },
                ]}>
                {label}
              </Text>
              {!compact && (
                <Text style={[styles.mode, { color: palette.textSecondary }]}>
                  {themeId === 'system'
                    ? 'FOLLOW SYSTEM'
                    : palette.mode === 'dark'
                      ? 'OLED DARK'
                      : 'PURE WHITE'}
                </Text>
              )}
              {selected && (
                <View style={[styles.selectedMark, { backgroundColor: palette.textPrimary }]}>
                  <Ionicons name="checkmark" size={12} color={palette.background} />
                </View>
              )}
            </View>
          </PressableCard>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
    paddingVertical: 4,
  },
  cardOuter: {
    width: 164,
  },
  card: {
    minHeight: 122,
    borderWidth: 1,
    borderRadius: 20,
    borderCurve: 'continuous',
    padding: 14,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  compactCard: {
    minHeight: 68,
    padding: 10,
    justifyContent: 'center',
  },
  swatches: {
    width: 48,
    height: 32,
    borderWidth: 1,
    borderRadius: 11,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  swatchDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  name: {
    fontFamily: typography.bodyMedium,
    fontSize: 13,
    marginTop: 10,
  },
  compactName: {
    marginTop: 0,
    paddingRight: 22,
  },
  mode: {
    fontFamily: typography.mono,
    fontSize: 9,
    letterSpacing: 0.7,
    marginTop: 3,
  },
  selectedMark: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
