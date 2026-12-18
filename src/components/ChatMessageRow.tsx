import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInUp, useReducedMotion } from 'react-native-reanimated';

import type { MediaPreviewSource } from '@/components/MediaPreviewModal';
import { RichMessageContent } from '@/components/RichMessageContent';
import { UtipalLogoMark } from '@/components/UtipalLogoMark';
import { useCueTheme } from '@/theme/ThemeProvider';
import { MOTION } from '@/theme/motion';
import { tokens } from '@/theme/tokens';
import { typography } from '@/theme/typography';

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  imageUri?: string;
  imageBase64?: string;
  imageSource?: MediaPreviewSource;
  hasImage?: boolean;
  mode?: 'chat_rizz' | 'screen_qa' | 'summarize' | 'assistant';
  thinkingDurationSeconds?: number;
  createdAt: Date;
};

type ChatMessageRowProps = {
  message: ChatMessage;
  disabled?: boolean;
  onCopy?: (content: string) => Promise<boolean>;
  onPreviewImage?: (uri: string, base64: string | undefined, source: MediaPreviewSource) => void;
  onResendEdit?: (message: ChatMessage, content: string) => Promise<void>;
};

export function ChatMessageRow({
  message,
  disabled = false,
  onCopy,
  onPreviewImage,
  onResendEdit,
}: ChatMessageRowProps) {
  const { theme } = useCueTheme();
  const reduceMotion = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    },
    [],
  );

  const copyMessage = async () => {
    if (!onCopy || disabled) return;
    if (!(await onCopy(message.content))) return;
    setCopied(true);
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), 1500);
  };

  const resendEdit = async () => {
    const updatedContent = editContent.trim();
    if (!onResendEdit || !updatedContent || disabled) return;
    await onResendEdit(message, updatedContent);
    setEditing(false);
  };

  if (message.role === 'user') {
    return (
      <Animated.View
        entering={
          reduceMotion
            ? undefined
            : FadeInUp.springify()
                .damping(MOTION.standardSpring.damping)
                .stiffness(MOTION.standardSpring.stiffness)
        }
        style={styles.userRow}>
        <View style={styles.userMessageGroup}>
          <View
            style={[
              styles.userBubble,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderSubtle,
              },
            ]}>
            {message.imageUri ? (
              <Pressable
                accessibilityRole={onPreviewImage ? 'button' : undefined}
                accessibilityLabel={onPreviewImage ? 'Preview attached image' : undefined}
                disabled={!onPreviewImage}
                onPress={() =>
                  onPreviewImage?.(
                    message.imageUri!,
                    message.imageBase64,
                    message.imageSource ?? 'upload',
                  )
                }>
                <Image
                  source={{ uri: message.imageUri }}
                  accessibilityLabel="Attached image"
                  style={styles.attachedImage}
                />
              </Pressable>
            ) : null}
            {editing ? (
              <View style={styles.editContainer}>
                <TextInput
                  accessibilityLabel="Edit your sent message"
                  editable={!disabled}
                  multiline
                  onChangeText={setEditContent}
                  value={editContent}
                  style={[styles.editInput, { color: theme.textPrimary }]}
                />
                <View style={styles.editActions}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={disabled}
                    hitSlop={8}
                    onPress={() => {
                      setEditContent(message.content);
                      setEditing(false);
                    }}
                    style={styles.editAction}>
                    <Text style={[styles.editActionText, { color: theme.textSecondary }]}>
                      Cancel
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={disabled || !editContent.trim()}
                    hitSlop={8}
                    onPress={() => void resendEdit()}
                    style={[
                      styles.saveEditAction,
                      { backgroundColor: theme.contrastButtonBg },
                      disabled || !editContent.trim() ? styles.disabled : null,
                    ]}>
                    <Text style={[styles.saveEditText, { color: theme.contrastButtonIcon }]}>
                      Save &amp; Resend
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Text selectable style={[styles.userText, { color: theme.textPrimary }]}>
                {message.content}
              </Text>
            )}
          </View>
          <View style={styles.messageActions}>
            {onCopy ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={copied ? 'Message copied' : 'Copy your message'}
                disabled={disabled}
                hitSlop={8}
                onPress={() => void copyMessage()}
                style={[styles.actionButton, disabled ? styles.disabled : null]}>
                <Ionicons
                  name={copied ? 'checkmark' : 'copy-outline'}
                  size={15}
                  color={copied ? theme.success : theme.textSecondary}
                />
                {copied ? (
                  <Text style={[styles.copyLabel, { color: theme.success }]}>Copied</Text>
                ) : null}
              </Pressable>
            ) : null}
            {onResendEdit ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit your sent message"
                disabled={disabled}
                hitSlop={8}
                onPress={() => {
                  setEditContent(message.content);
                  setEditing(true);
                }}
                style={[styles.actionButton, disabled ? styles.disabled : null]}>
                <Ionicons name="pencil-outline" size={15} color={theme.textSecondary} />
              </Pressable>
            ) : null}
          </View>
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      entering={
        reduceMotion
          ? undefined
          : FadeInUp.springify()
              .damping(MOTION.standardSpring.damping)
              .stiffness(MOTION.standardSpring.stiffness)
      }
      style={styles.assistantRow}>
      <View pointerEvents="none" style={styles.mascot}>
        <UtipalLogoMark animated state="done" size={27} accessibilityLabel="Utipal response" />
      </View>
      <View style={styles.assistantContent}>
        {message.thinkingDurationSeconds !== undefined ? (
          <Animated.View
            entering={FadeIn.duration(280)}
            style={[styles.thoughtTag, { backgroundColor: theme.surface }]}>
            <Text style={[styles.thoughtText, { color: theme.textSecondary }]}>
              Thought for {message.thinkingDurationSeconds}s
            </Text>
          </Animated.View>
        ) : null}
        <RichMessageContent content={message.content} />
        {onCopy ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copied ? 'Utipal response copied' : 'Copy Utipal response'}
            disabled={disabled}
            hitSlop={8}
            onPress={() => void copyMessage()}
            style={styles.copyButton}>
            <Ionicons
              name={copied ? 'checkmark' : 'copy-outline'}
              size={14}
              color={copied ? theme.success : theme.textSecondary}
            />
            <Text style={[styles.copyLabel, { color: copied ? theme.success : theme.textSecondary }]}>
              {copied ? 'Copied' : 'Copy'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  userRow: {
    width: '100%',
    alignItems: 'flex-end',
    marginVertical: 8,
  },
  userMessageGroup: {
    maxWidth: '88%',
    alignItems: 'flex-end',
  },
  userBubble: {
    maxWidth: '100%',
    borderWidth: 1,
    borderRadius: 22,
    borderCurve: 'continuous',
    borderBottomRightRadius: 7,
    paddingHorizontal: 15,
    paddingVertical: 11,
    gap: 8,
  },
  attachedImage: {
    width: 188,
    height: 164,
    borderRadius: 15,
    borderCurve: 'continuous',
    resizeMode: 'cover',
  },
  userText: {
    fontFamily: typography.bodyMedium,
    fontSize: 15,
    lineHeight: 22,
  },
  editContainer: {
    minWidth: 190,
    gap: tokens.spacing.sm,
  },
  editInput: {
    minHeight: 54,
    maxHeight: 160,
    padding: 0,
    fontFamily: typography.bodyMedium,
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  editActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: tokens.spacing.xs,
  },
  editAction: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: tokens.spacing.sm,
  },
  editActionText: {
    fontFamily: typography.bodyMedium,
    fontSize: 11,
  },
  saveEditAction: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: tokens.spacing.sm,
    borderRadius: tokens.radius.pill,
  },
  saveEditText: {
    fontFamily: typography.bodyBold,
    fontSize: 11,
  },
  messageActions: {
    minHeight: 27,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: tokens.spacing.md,
    paddingHorizontal: tokens.spacing.xs,
  },
  actionButton: {
    minWidth: 28,
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  assistantRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    marginVertical: 9,
  },
  mascot: {
    width: 28,
    height: 30,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  assistantContent: {
    flex: 1,
    minWidth: 0,
    paddingTop: 1,
  },
  thoughtTag: {
    alignSelf: 'flex-start',
    borderRadius: 9999,
    borderCurve: 'continuous',
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginBottom: 7,
  },
  thoughtText: {
    fontFamily: typography.bodyMedium,
    fontSize: 9,
    letterSpacing: 0.1,
  },
  copyButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingRight: 10,
  },
  copyLabel: {
    fontFamily: typography.bodyMedium,
    fontSize: 10,
  },
  disabled: {
    opacity: 0.45,
  },
});
