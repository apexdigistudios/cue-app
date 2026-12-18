import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { PressableCard } from '@/components/PressableCard';
import { cueTools, type CueToolId } from '@/tools';
import { useCueTheme } from '@/theme/ThemeProvider';
import { tokens } from '@/theme/tokens';

export type ComposerToolId = CueToolId;

type ToolsPopoverMenuProps = {
  onClose: () => void;
  onSelect: (tool: ComposerToolId) => void;
};

export function ToolsPopoverMenu({ onClose, onSelect }: ToolsPopoverMenuProps) {
  const { theme } = useCueTheme();
  const reduceMotion = useReducedMotion();

  return (
    <Animated.View
      accessibilityViewIsModal
      entering={
        reduceMotion
          ? undefined
          : FadeInUp
              .springify()
              .damping(tokens.springs.standard.damping)
              .stiffness(tokens.springs.standard.stiffness)
      }
      style={[
        styles.menu,
        { backgroundColor: theme.surfaceElevated, borderColor: theme.borderSubtle },
      ]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>Utipal tools</Text>
        <PressableCard
          accessibilityRole="button"
          accessibilityLabel="Close Utipal tools"
          onPress={onClose}
          style={styles.closeButton}>
          <View style={styles.closeButtonInner}>
            <Ionicons name="close" size={18} color={theme.textSecondary} />
          </View>
        </PressableCard>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}>
        {cueTools.map((tool) => (
          <PressableCard
            key={tool.id}
            accessibilityRole="button"
            accessibilityLabel={tool.title}
            onPress={() => onSelect(tool.id)}
            style={styles.rowOuter}>
            <View style={[styles.row, { borderColor: theme.borderSubtle }]}>
              <Ionicons
                name={tool.icon}
                size={19}
                color={tokens.ai.toolTints[tool.tint]}
                style={styles.toolIcon}
              />
              <Text numberOfLines={1} style={[styles.label, { color: theme.textPrimary }]}>
                {tool.title}
              </Text>
              <Ionicons name="chevron-forward" size={14} color={theme.textSecondary} />
            </View>
          </PressableCard>
        ))}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: 'absolute',
    zIndex: 20,
    bottom: 69,
    right: 42,
    width: '86%',
    maxWidth: 310,
    maxHeight: 330,
    borderWidth: tokens.spacing.hairline,
    borderRadius: tokens.radius.lg,
    borderCurve: 'continuous',
    padding: 9,
    shadowColor: tokens.colors.dark.canvas,
    shadowOpacity: 0.22,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  header: {
    minHeight: 34,
    paddingHorizontal: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: tokens.typography.fontFamily.bodyBold,
    fontSize: 13,
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderCurve: 'continuous',
  },
  closeButtonInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexShrink: 1,
  },
  list: {
    gap: 2,
  },
  rowOuter: {
    width: '100%',
  },
  row: {
    minHeight: 42,
    borderBottomWidth: tokens.spacing.hairline,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  label: {
    flex: 1,
    minWidth: 0,
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.small,
  },
  toolIcon: {
    width: 23,
    textAlign: 'center',
  },
});
