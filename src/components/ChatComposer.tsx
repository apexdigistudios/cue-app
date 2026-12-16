import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  Image,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
} from 'react-native-reanimated';

import { PressableCard } from '@/components/PressableCard';
import { ToolsPopoverMenu, type ComposerToolId } from '@/components/ToolsPopoverMenu';
import type { CueToolMode } from '@/services/aiService';
import { useCueTheme } from '@/theme/ThemeProvider';
import { tokens } from '@/theme/tokens';

type SpringButtonProps = {
  accessibilityLabel: string;
  children: ReactNode;
  disabled?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
};

function SpringButton({
  accessibilityLabel,
  children,
  disabled = false,
  onPress,
  style,
}: SpringButtonProps) {
  return (
    <PressableCard
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      style={style}>
      <View style={styles.buttonHit}>
        {children}
      </View>
    </PressableCard>
  );
}

type ChatComposerProps = {
  value: string;
  selectedImageUri?: string;
  activeMode?: CueToolMode | null;
  loading: boolean;
  onChangeText: (value: string) => void;
  onSubmit: () => void;
  onPressAttachment: () => void;
  onPressVoice: () => void;
  onRemoveImage: () => void;
  onClearMode: () => void;
  onSelectTool: (tool: ComposerToolId) => void;
};

const modeLabels: Record<CueToolMode, { emoji: string; label: string }> = {
  chat_rizz: { emoji: '⚡', label: 'Reply Helper' },
  summarize: { emoji: '📝', label: 'Summarize' },
  screen_qa: { emoji: '🔍', label: 'Explain' },
  live_playground: { emoji: '📱', label: 'Live Playground' },
};

export function ChatComposer({
  value,
  selectedImageUri,
  activeMode,
  loading,
  onChangeText,
  onSubmit,
  onPressAttachment,
  onPressVoice,
  onRemoveImage,
  onClearMode,
  onSelectTool,
}: ChatComposerProps) {
  const { theme } = useCueTheme();
  const [inputHeight, setInputHeight] = useState(34);
  const [toolsVisible, setToolsVisible] = useState(false);
  const hasDraft = value.trim().length > 0 || Boolean(selectedImageUri);

  return (
    <View style={styles.container}>
      {toolsVisible ? (
        <ToolsPopoverMenu
          onClose={() => setToolsVisible(false)}
          onSelect={(tool) => {
            setToolsVisible(false);
            onSelectTool(tool);
          }}
        />
      ) : null}
      <SpringButton
        accessibilityLabel="Open attachments and actions"
        disabled={loading}
        onPress={onPressAttachment}
        style={[styles.plusButton, { backgroundColor: theme.surfacePill }]}>
        <Ionicons name="add" size={22} color={theme.textPrimary} />
      </SpringButton>

      <View
        style={[
          styles.capsule,
          {
            backgroundColor: theme.surfacePill,
            borderColor: theme.borderHairline,
          },
        ]}>
        {activeMode ? (
          <View style={[styles.modeBadge, { backgroundColor: theme.ai.softTint }]}>
            <Text style={styles.modeEmoji}>{modeLabels[activeMode].emoji}</Text>
            <Text style={[styles.modeBadgeText, { color: theme.accentPrimary }]}>
              {modeLabels[activeMode].label}
            </Text>
            <SpringButton
              accessibilityLabel={`Remove ${modeLabels[activeMode].label} mode`}
              onPress={onClearMode}
              style={styles.modeClearButton}>
              <Ionicons name="close" size={14} color={theme.accentPrimary} />
            </SpringButton>
          </View>
        ) : null}
        {selectedImageUri ? (
          <View style={styles.attachmentPreview}>
            <Image source={{ uri: selectedImageUri }} style={styles.previewImage} />
            <SpringButton
              accessibilityLabel="Remove attached image"
              onPress={onRemoveImage}
              style={[styles.removeImageButton, { backgroundColor: theme.surfaceElevated }]}>
              <Ionicons name="close" size={14} color={theme.textPrimary} />
            </SpringButton>
          </View>
        ) : null}
        <View style={styles.inputRow}>
          <TextInput
            accessibilityLabel="Ask Utipal anything"
            placeholder="Ask Utipal anything..."
            placeholderTextColor={theme.textPlaceholder}
            value={value}
            multiline
            scrollEnabled={false}
            autoCorrect={false}
            spellCheck={false}
            onContentSizeChange={(event) => {
              const contentHeight = event.nativeEvent.contentSize?.height;
              if (typeof contentHeight === 'number') {
                setInputHeight(Math.max(34, Math.min(120, contentHeight)));
              }
            }}
            onChangeText={(text) => {
              onChangeText(text);
              if (!text) setInputHeight(34);
            }}
            onSubmitEditing={onSubmit}
            returnKeyType="send"
            textAlignVertical="center"
            underlineColorAndroid="transparent"
            style={[
              styles.input,
              { color: theme.textPrimary, height: inputHeight },
              Platform.OS === 'web'
                ? ({ outlineStyle: 'none' } as unknown as TextStyle)
                : null,
            ]}
          />
          <SpringButton
            accessibilityLabel="Open Utipal tools"
            disabled={loading}
            onPress={() => setToolsVisible((visible) => !visible)}
            style={styles.libraryButton}>
            <Ionicons name="library-outline" size={19} color={theme.textSecondary} />
          </SpringButton>
          <Animated.View
            key={hasDraft ? 'send' : 'voice'}
            entering={FadeIn.duration(150)}
            exiting={FadeOut.duration(110)}>
            <SpringButton
              accessibilityLabel={hasDraft ? 'Send message to Utipal' : 'Voice input'}
              disabled={hasDraft && loading}
              onPress={hasDraft ? onSubmit : onPressVoice}
              style={[
                styles.trailingButton,
                {
                  backgroundColor: theme.contrastButtonBg,
                },
                hasDraft && loading ? styles.disabled : null,
              ]}>
              {hasDraft ? (
                <Ionicons name="arrow-up" size={19} color={theme.contrastButtonIcon} />
              ) : (
                <Ionicons name="pulse-outline" size={18} color={theme.contrastButtonIcon} />
              )}
            </SpringButton>
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: tokens.spacing.sm,
  },
  buttonHit: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusButton: {
    width: 38,
    height: 38,
    borderRadius: tokens.radius.pill,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  capsule: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    borderWidth: tokens.spacing.hairline,
    borderRadius: tokens.radius.pill,
    borderCurve: 'continuous',
    paddingHorizontal: 7,
    paddingTop: 5,
    paddingBottom: 5,
    shadowColor: tokens.colors.dark.canvas,
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  modeBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: tokens.radius.pill,
    marginLeft: 5,
    marginTop: 4,
    paddingLeft: 9,
    paddingRight: 4,
    minHeight: 25,
    gap: 5,
    marginBottom: 1,
  },
  modeEmoji: {
    fontSize: 12,
  },
  modeBadgeText: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.caption,
  },
  modeClearButton: {
    width: 21,
    height: 21,
    borderRadius: tokens.radius.pill,
  },
  attachmentPreview: {
    alignSelf: 'flex-start',
    marginLeft: 5,
    marginTop: 2,
    marginBottom: 4,
    position: 'relative',
  },
  previewImage: {
    width: 50,
    height: 42,
    borderRadius: tokens.radius.sm + tokens.spacing.xxs,
    borderCurve: 'continuous',
  },
  removeImageButton: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.colors.dark.hairline,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    minHeight: 34,
    gap: 2,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 34,
    maxHeight: 120,
    paddingHorizontal: 5,
    paddingVertical: 6,
    fontFamily: tokens.typography.fontFamily.body,
    fontSize: tokens.typography.size.body,
    lineHeight: 21,
  },
  libraryButton: {
    width: 32,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trailingButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 0,
  },
  disabled: {
    opacity: 0.55,
  },
});
