import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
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
  LinearTransition,
} from 'react-native-reanimated';

import { PressableCard } from '@/components/PressableCard';
import { ToolsPopoverMenu, type ComposerToolId } from '@/components/ToolsPopoverMenu';
import type { CueToolMode } from '@/services/aiService';
import { useCueTheme } from '@/theme/ThemeProvider';
import { SCROLL_CONFIG } from '@/theme/motion';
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
  onPreviewImage?: () => void;
  maxInputHeight?: number;
  inputScrollThresholdPx?: number;
  activeMode?: CueToolMode | null;
  loading: boolean;
  onChangeText: (value: string) => void;
  onSubmit: () => void;
  onPressAttachment: () => void;
  onPressVoice: () => void;
  onStop: () => void;
  onRemoveImage: () => void;
  onClearMode: () => void;
  onSelectTool: (tool: ComposerToolId) => void;
  onSelectQuickCommand: (tool: ComposerToolId, extraPrompt: string) => void;
};

const modeLabels: Record<
  CueToolMode,
  { icon: ComponentProps<typeof Ionicons>['name']; label: string; color: string }
> = {
  chat_rizz: {
    icon: 'chatbubble-ellipses-outline',
    label: 'Reply Helper',
    color: tokens.ai.toolTints.reply,
  },
  summarize: {
    icon: 'reader-outline',
    label: 'Summarize',
    color: tokens.ai.toolTints.summarize,
  },
  screen_qa: {
    icon: 'bulb-outline',
    label: 'Explain',
    color: tokens.ai.toolTints.explain,
  },
  live_playground: {
    icon: 'phone-portrait-outline',
    label: 'Live Playground',
    color: tokens.ai.sapphireCore,
  },
};

export function ChatComposer({
  value,
  selectedImageUri,
  onPreviewImage,
  maxInputHeight,
  inputScrollThresholdPx,
  activeMode,
  loading,
  onChangeText,
  onSubmit,
  onPressAttachment,
  onPressVoice,
  onStop,
  onRemoveImage,
  onClearMode,
  onSelectTool,
  onSelectQuickCommand,
}: ChatComposerProps) {
  const { theme } = useCueTheme();
  const [inputHeight, setInputHeight] = useState(24);
  const [inputScrollable, setInputScrollable] = useState(false);
  const [toolsVisible, setToolsVisible] = useState(false);
  const slashCommands = value.startsWith('/');
  const contentMaxHeight = slashCommands
    ? selectedImageUri
      ? 60
      : 80
    : selectedImageUri
      ? 96
      : SCROLL_CONFIG.composerMaxHeight;
  const inputMaxHeight = Math.min(maxInputHeight ?? contentMaxHeight, contentMaxHeight);
  const scrollThresholdPx = Math.min(
    inputScrollThresholdPx ?? inputMaxHeight,
    inputMaxHeight,
  );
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
      <View
        style={[
          styles.composerBox,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.borderSubtle,
          },
        ]}>
        {selectedImageUri ? (
          <View style={styles.attachmentPreview}>
            <Pressable
              accessibilityRole={onPreviewImage ? 'button' : undefined}
              accessibilityLabel={onPreviewImage ? 'Preview attached image' : undefined}
              disabled={!onPreviewImage}
              onPress={onPreviewImage}>
              <Image source={{ uri: selectedImageUri }} style={styles.previewImage} />
            </Pressable>
            <SpringButton
              accessibilityLabel="Remove attached image"
              onPress={onRemoveImage}
              style={[styles.removeImageButton, { backgroundColor: theme.surfaceElevated }]}>
              <Ionicons name="close" size={14} color={theme.textPrimary} />
            </SpringButton>
          </View>
        ) : null}
        <Animated.View
          layout={LinearTransition.duration(160)}
          style={[
            styles.inputWrap,
            { height: Math.min(inputHeight, inputMaxHeight) },
          ]}>
          <TextInput
            accessibilityLabel="Ask Utipal anything"
            placeholder="Ask Utipal anything, or type / for tools..."
            placeholderTextColor={theme.textPlaceholder}
            value={value}
            multiline
            scrollEnabled={inputScrollable || inputHeight > inputMaxHeight}
            autoCorrect={false}
            spellCheck={false}
            onContentSizeChange={(event) => {
              const contentHeight = event.nativeEvent.contentSize?.height;
              if (typeof contentHeight === 'number') {
                setInputHeight(Math.max(24, Math.min(inputMaxHeight, contentHeight)));
                setInputScrollable(contentHeight > scrollThresholdPx);
              }
            }}
            onChangeText={(text) => {
              onChangeText(text);
              if (!text) {
                setInputHeight(24);
                setInputScrollable(false);
              }
            }}
            onSubmitEditing={onSubmit}
            returnKeyType="send"
            textAlignVertical="top"
            underlineColorAndroid="transparent"
            style={[
              styles.input,
              { color: theme.textPrimary },
              Platform.OS === 'web'
                ? ({ outlineStyle: 'none' } as unknown as TextStyle)
                : null,
            ]}
          />
        </Animated.View>
        {slashCommands ? (
          <ScrollView
            horizontal
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={16}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.commandStrip}>
            {quickCommands.map((command) => (
              <SpringButton
                key={command.tool}
                accessibilityLabel={`Run ${command.label.slice(1)}`}
                disabled={loading}
                onPress={() => {
                  const extraPrompt = value.replace(/^\/\S*\s*/, '').trim();
                  onSelectQuickCommand(command.tool, extraPrompt);
                }}
                style={[
                  styles.commandChip,
                  { backgroundColor: theme.surfacePill, borderColor: theme.borderSubtle },
                ]}>
                <Text style={[styles.commandText, { color: theme.textSecondary }]}>
                  {command.label}
                </Text>
              </SpringButton>
            ))}
          </ScrollView>
        ) : null}
        <View style={styles.actionBar}>
          <View style={styles.leftActions}>
            <SpringButton
              accessibilityLabel="Open attachments and actions"
              disabled={loading}
              onPress={onPressAttachment}
              style={[styles.plusButton, { backgroundColor: theme.surfacePill }]}>
              <Ionicons name="add" size={22} color={theme.textPrimary} />
            </SpringButton>
            {activeMode ? (
              <View
                style={[
                  styles.modeBadge,
                  {
                    backgroundColor: theme.ai.softTint,
                    maxWidth: selectedImageUri ? 118 : 156,
                  },
                ]}>
                <Ionicons
                  name={modeLabels[activeMode].icon}
                  size={14}
                  color={modeLabels[activeMode].color}
                />
                <Text
                  numberOfLines={1}
                  style={[styles.modeBadgeText, { color: modeLabels[activeMode].color }]}>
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
          </View>
          <View style={styles.rightActions}>
            <SpringButton
              accessibilityLabel="Open Utipal tools"
              disabled={loading}
              onPress={() => setToolsVisible((visible) => !visible)}
              style={styles.libraryButton}>
              <Ionicons name="library-outline" size={19} color={theme.textSecondary} />
            </SpringButton>
            <Animated.View
              key={loading ? 'stop' : hasDraft ? 'send' : 'voice'}
              entering={FadeIn.duration(150)}
              exiting={FadeOut.duration(110)}>
              <SpringButton
                accessibilityLabel={loading ? 'Stop response' : hasDraft ? 'Send message to Utipal' : 'Voice input'}
                onPress={loading ? onStop : hasDraft ? onSubmit : onPressVoice}
                style={[
                  styles.trailingButton,
                  { backgroundColor: theme.contrastButtonBg },
                ]}>
                {loading ? (
                  <Ionicons name="stop" size={15} color={theme.contrastButtonIcon} />
                ) : hasDraft ? (
                  <Ionicons name="arrow-up" size={19} color={theme.contrastButtonIcon} />
                ) : (
                  <Ionicons name="pulse-outline" size={18} color={theme.contrastButtonIcon} />
                )}
              </SpringButton>
            </Animated.View>
          </View>
        </View>
      </View>
    </View>
  );
}

const quickCommands: { label: string; tool: ComposerToolId }[] = [
  { label: '/summarize', tool: 'summarize' },
  { label: '/explain', tool: 'explain' },
  { label: '/translate', tool: 'translate' },
  { label: '/reply', tool: 'reply-helper' },
  { label: '/fact-check', tool: 'fact-check' },
];

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    zIndex: 2,
    width: '100%',
  },
  buttonHit: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusButton: {
    width: 36,
    height: 36,
    borderRadius: tokens.radius.pill,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerBox: {
    flex: 1,
    minWidth: 0,
    maxHeight: 200,
    borderWidth: 1,
    borderRadius: 24,
    borderCurve: 'continuous',
    paddingHorizontal: tokens.spacing.sm,
    paddingTop: tokens.spacing.sm,
    paddingBottom: tokens.spacing.xs,
    shadowColor: tokens.colors.dark.canvas,
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  modeBadge: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: tokens.radius.pill,
    paddingLeft: 9,
    paddingRight: 4,
    minHeight: 25,
    gap: 5,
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
  input: {
    flex: 1,
    width: '100%',
    minWidth: 0,
    minHeight: 24,
    paddingHorizontal: 0,
    paddingVertical: 2,
    fontFamily: tokens.typography.fontFamily.body,
    fontSize: tokens.typography.size.body,
    lineHeight: 21,
  },
  inputWrap: {
    minHeight: 24,
    marginBottom: tokens.spacing.xs,
  },
  commandStrip: {
    gap: tokens.spacing.xs,
    paddingBottom: tokens.spacing.sm,
  },
  commandChip: {
    minHeight: 28,
    borderWidth: tokens.spacing.hairline,
    borderRadius: tokens.radius.pill,
    paddingHorizontal: tokens.spacing.sm,
  },
  commandText: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.caption,
  },
  actionBar: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacing.xs,
  },
  leftActions: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.xs,
  },
  rightActions: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.xxs,
  },
  libraryButton: {
    width: 32,
    height: 36,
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
  },
});
