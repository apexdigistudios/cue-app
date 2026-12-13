import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';

import { CueCustomIcon, type CueCustomIconName } from '@/components/CueCustomIcon';
import { PressableCard } from '@/components/PressableCard';
import { useCueTheme } from '@/theme/ThemeProvider';
import { tokens } from '@/theme/tokens';

export type ComposerToolId =
  | 'chat-rizz'
  | 'screen-qa'
  | 'summarize'
  | 'scene-id'
  | 'translate'
  | 'song-id';

const tools: { id: ComposerToolId; label: string; icon: CueCustomIconName }[] = [
  { id: 'chat-rizz', label: 'Chat & Rizz Co-Pilot', icon: 'rizz-chat' },
  { id: 'screen-qa', label: 'Live Screen Q&A', icon: 'screen-scan' },
  { id: 'summarize', label: 'Smart Summarizer', icon: 'checklist' },
  { id: 'scene-id', label: 'Scene & Video ID', icon: 'video' },
  { id: 'translate', label: 'Dialogue Translator', icon: 'network' },
  { id: 'song-id', label: 'Song Identifier', icon: 'audio-bars' },
];

type ToolsPopoverMenuProps = {
  onClose: () => void;
  onSelect: (tool: ComposerToolId) => void;
};

export function ToolsPopoverMenu({ onClose, onSelect }: ToolsPopoverMenuProps) {
  const { theme } = useCueTheme();

  return (
    <Animated.View
      accessibilityViewIsModal
      entering={FadeInUp
        .springify()
        .damping(tokens.springs.standard.damping)
        .stiffness(tokens.springs.standard.stiffness)}
      style={[
        styles.menu,
        { backgroundColor: theme.surfaceElevated, borderColor: theme.borderSubtle },
      ]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>Cue tools</Text>
        <PressableCard
          accessibilityRole="button"
          accessibilityLabel="Close Cue tools"
          onPress={onClose}
          style={styles.closeButton}>
          <View style={styles.closeButtonInner}>
            <CueCustomIcon name="close" size={17} color={theme.textSecondary} />
          </View>
        </PressableCard>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}>
        {tools.map((tool) => (
          <PressableCard
            key={tool.id}
            accessibilityRole="button"
            accessibilityLabel={tool.label}
            onPress={() => onSelect(tool.id)}
            style={styles.rowOuter}>
            <View style={[styles.row, { borderColor: theme.borderSubtle }]}>
              <CueCustomIcon name={tool.icon} size={19} color={theme.textSecondary} />
              <Text numberOfLines={1} style={[styles.label, { color: theme.textPrimary }]}>
                {tool.label}
              </Text>
              <CueCustomIcon name="chevron-right" size={14} color={theme.textSecondary} />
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
});
