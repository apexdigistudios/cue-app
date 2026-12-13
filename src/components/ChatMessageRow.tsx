import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';

import { CueOrb } from '@/components/CueOrb';
import { useCueTheme } from '@/theme/ThemeProvider';
import { typography } from '@/theme/typography';

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  imageUri?: string;
  thinkingDurationSeconds?: number;
  createdAt: Date;
};

type ChatMessageRowProps = {
  message: ChatMessage;
  onCopy?: (content: string) => void;
};

export function ChatMessageRow({ message, onCopy }: ChatMessageRowProps) {
  const { theme } = useCueTheme();

  if (message.role === 'user') {
    return (
      <Animated.View
        entering={FadeInUp.springify().damping(20).stiffness(260)}
        style={styles.userRow}>
        <View
          style={[
            styles.userBubble,
            {
              backgroundColor: theme.surface,
              borderColor: theme.borderSubtle,
            },
          ]}>
          {message.imageUri ? (
            <Image
              source={{ uri: message.imageUri }}
              accessibilityLabel="Attached image"
              style={styles.attachedImage}
            />
          ) : null}
          <Text selectable style={[styles.userText, { color: theme.textPrimary }]}>
            {message.content}
          </Text>
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      entering={FadeInUp.springify().damping(20).stiffness(260)}
      style={styles.assistantRow}>
      <View pointerEvents="none" style={styles.orb}>
        <CueOrb mood="idle" size={27} accessibilityLabel="Cue" />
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
        <Text selectable style={[styles.assistantText, { color: theme.textPrimary }]}>
          {message.content}
        </Text>
        {onCopy ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Copy Cue response"
            onPress={() => onCopy(message.content)}
            style={styles.copyButton}>
            <Ionicons name="copy-outline" size={14} color={theme.textSecondary} />
            <Text style={[styles.copyLabel, { color: theme.textSecondary }]}>Copy</Text>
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
  userBubble: {
    maxWidth: '88%',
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
  assistantRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    marginVertical: 9,
  },
  orb: {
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
    borderRadius: 10,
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
  assistantText: {
    fontFamily: typography.body,
    fontSize: 15,
    lineHeight: 23,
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
});
