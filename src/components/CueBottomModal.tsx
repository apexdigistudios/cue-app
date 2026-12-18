import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { ServiceStatusBanner } from '@/components/ServiceStatusBanner';
import { UtipalLogoMark } from '@/components/UtipalLogoMark';
import { sendCueRequest, type CueResponse } from '@/services/aiService';
import { getCueErrorMessage } from '@/services/serviceErrors';
import { useCueTheme } from '@/theme/ThemeProvider';
import { MOTION } from '@/theme/motion';
import { tokens } from '@/theme/tokens';
import { typography } from '@/theme/typography';

export type CueContext = 'chat' | 'movie' | 'reading' | 'image' | 'general';

type CueBottomModalProps = {
  visible: boolean;
  context?: CueContext;
  screenText: string;
  onClose: () => void;
};

const copy: Record<CueContext, { title: string; subtitle: string; suggestion: string }> = {
  chat: {
    title: 'Find the right words.',
    subtitle: 'Utipal can help with the tone, timing, and what to say next.',
    suggestion: 'Give me 3 reply options',
  },
  movie: {
    title: 'What’s happening here?',
    subtitle: 'Ask about the scene, a detail, or the moment you just noticed.',
    suggestion: 'Explain this scene',
  },
  reading: {
    title: 'Get the big picture.',
    subtitle: 'Pull out the key idea, explain a passage, or keep the nuance.',
    suggestion: 'Give me the short version',
  },
  image: {
    title: 'Take a closer look.',
    subtitle: 'Ask about details, style, or what stands out in the image.',
    suggestion: 'What should I notice?',
  },
  general: {
    title: 'What’s on your mind?',
    subtitle: 'Ask Utipal about what you’re reading, watching, or working on.',
    suggestion: 'Help me figure this out',
  },
};

export default function CueBottomModal({
  visible,
  context = 'general',
  screenText,
  onClose,
}: CueBottomModalProps) {
  const { theme } = useCueTheme();
  const reduceMotion = useReducedMotion();
  const { height } = useWindowDimensions();
  const [prompt, setPrompt] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [response, setResponse] = useState<CueResponse>();
  const [conversationId, setConversationId] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [animationReady, setAnimationReady] = useState(false);
  const sheetHeight = Math.min(430, Math.max(286, height * 0.46));
  const translateY = useSharedValue(sheetHeight + 24);
  const content = copy[context];

  useEffect(() => {
    translateY.value = reduceMotion
      ? visible
        ? 0
        : sheetHeight + 24
      : withSpring(visible ? 0 : sheetHeight + 24, MOTION.sheetSpring);
  }, [reduceMotion, visible, sheetHeight, translateY]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setAnimationReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: animationReady ? translateY.value : sheetHeight + 24 }],
  }));

  const send = async (question = prompt.trim()) => {
    if (loading) return;
    if (!question) {
      setError('Choose a suggestion or type a question to get started.');
      return;
    }
    setError('');
    setNotice('');
    setResponse(undefined);
    setLoading(true);
    try {
      const isChat = context === 'chat';
      const summarizeScreen = /\b(summarize|summary|summarise|tl;dr|key takeaways)\b/i.test(question);
      const result = await sendCueRequest({
        mode: isChat ? 'chat_rizz' : summarizeScreen ? 'summarize' : 'screen_qa',
        userPrompt: question,
        screenText,
        ...(isChat ? { tone: 'smooth_rizz' as const } : {}),
        conversationId,
      });
      setResponse(result.response);
      setConversationId(result.conversationId);
      setPrompt(question);
      if (result.persistenceWarning) setNotice(result.persistenceWarning);
    } catch (cause: unknown) {
      setError(getCueErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  };

  const copyText = async (value: string) => {
    try {
      const copied = await Clipboard.setStringAsync(value);
      if (!copied) throw new Error('Clipboard access is unavailable.');
      setNotice('Copied to clipboard.');
      setError('');
    } catch (cause: unknown) {
      setError(getCueErrorMessage(cause));
    }
  };

  return (
    <View
      pointerEvents={visible ? 'box-none' : 'none'}
      style={styles.overlay}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}>
      <Animated.View
        accessibilityViewIsModal={false}
        style={[
          styles.sheet,
          {
            height: sheetHeight,
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.borderSubtle,
          },
          sheetStyle,
        ]}>
        <LinearGradient
          colors={[theme.surfaceElevated, theme.surface]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.sheetGradient, { borderColor: theme.borderSubtle }]}
        />
        <ScrollView
          style={styles.sheetContent}
          contentContainerStyle={styles.sheetContentInner}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={[styles.eyebrow, { color: theme.accentPrimary }]}>
                CUE IS RIGHT HERE
              </Text>
              <Text style={[styles.title, { color: theme.textPrimary }]}>{content.title}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close Utipal assistant"
              onPress={onClose}
              style={[styles.closeButton, { backgroundColor: theme.background }]}>
              <Text style={[styles.closeIcon, { color: theme.textSecondary }]}>×</Text>
            </Pressable>
          </View>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{content.subtitle}</Text>
          <Pressable
            accessibilityRole="button"
            disabled={loading}
            onPress={() => void send(content.suggestion)}
            style={[styles.suggestion, { backgroundColor: theme.background }]}>
            <Text style={[styles.suggestionText, { color: theme.textPrimary }]}>
              {loading ? 'Utipal is thinking…' : content.suggestion}
            </Text>
            <Text style={[styles.suggestionArrow, { color: theme.accentSecondary }]}>{'>'}</Text>
          </Pressable>
          <View style={[styles.composer, { backgroundColor: theme.background }]}>
            <TextInput
              accessibilityLabel="Ask Utipal about this screen"
              placeholder="Ask me anything..."
              placeholderTextColor={theme.textPlaceholder}
              value={prompt}
              onChangeText={(value) => {
                setPrompt(value);
                setNotice('');
                setError('');
              }}
              onSubmitEditing={() => void send()}
              returnKeyType="send"
              style={[styles.input, { color: theme.textPrimary }]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send question to Utipal"
              disabled={loading}
              onPress={() => void send()}
              style={styles.sendButton}>
              <LinearGradient
                colors={[theme.accentPrimary, theme.accentSecondary]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.sendGradient}>
                {loading ? (
                  <UtipalLogoMark animated state="thinking" size={25} />
                ) : (
                  <Text style={[styles.sendIcon, { color: theme.textPrimary }]}>{'>'}</Text>
                )}
              </LinearGradient>
            </Pressable>
          </View>
          {response?.mode === 'chat_rizz' && (
            <View style={styles.responseList}>
              {response.replies.map((reply, index) => (
                <Pressable
                  key={`${index}-${reply}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Copy reply option ${index + 1}`}
                  onPress={() => void copyText(reply)}
                  style={[styles.replyPill, { backgroundColor: theme.background }]}>
                  <Text selectable style={[styles.replyText, { color: theme.textPrimary }]}>
                    {reply}
                  </Text>
                  <Ionicons name="copy-outline" size={15} color={theme.accentPrimary} />
                </Pressable>
              ))}
              <Text style={[styles.rationale, { color: theme.textSecondary }]}>
                {response.tip}
              </Text>
            </View>
          )}
          {(response?.mode === 'screen_qa' || response?.mode === 'assistant') && (
            <View style={[styles.answerCard, { backgroundColor: theme.background }]}>
              <Text selectable style={[styles.answerText, { color: theme.textPrimary }]}>
                {response.answer}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Copy Utipal answer"
                onPress={() => void copyText(response.answer)}
                style={styles.copyAnswer}>
                <Text style={[styles.copyAnswerText, { color: theme.accentPrimary }]}>
                  Copy answer
                </Text>
              </Pressable>
              {response.mode === 'screen_qa'
                ? response.followUps.map((followUp, index) => (
                    <Pressable
                      key={`${index}-${followUp}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Ask follow-up: ${followUp}`}
                      disabled={loading}
                      onPress={() => void send(followUp)}
                      style={[styles.followUp, { borderColor: theme.borderSubtle }]}>
                      <Text style={[styles.followUpText, { color: theme.accentPrimary }]}>
                        {followUp}
                      </Text>
                    </Pressable>
                  ))
                : null}
            </View>
          )}
          {response?.mode === 'summarize' && (
            <View style={[styles.answerCard, { backgroundColor: theme.background }]}>
              <Text style={[styles.rationale, { color: theme.accentPrimary }]}>
                {response.tldr}
              </Text>
              {response.bullets.map((item) => (
                <Text key={item} style={[styles.answerText, { color: theme.textPrimary }]}>
                  {'• '}{item}
                </Text>
              ))}
            </View>
          )}
          {error ? <ServiceStatusBanner message={error} /> : null}
          {notice ? <ServiceStatusBanner tone="info" message={notice} /> : null}
          <View style={styles.footer}>
            <View style={[styles.liveDot, { backgroundColor: theme.success }]} />
            <Text style={[styles.footerText, { color: theme.textSecondary }]}>
              THE SCREEN ABOVE STAYS SHARP & CLEAR
            </Text>
          </View>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    zIndex: 120,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderCurve: 'continuous',
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    borderRadius: 28,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: tokens.colors.effects.shadow,
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.14,
    shadowRadius: 22,
    elevation: 18,
  },
  sheetGradient: {
    ...StyleSheet.absoluteFill,
    borderRadius: 28,
  },
  sheetContent: {
    flex: 1,
  },
  sheetContentInner: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 15,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  headerCopy: {
    flex: 1,
  },
  eyebrow: {
    fontFamily: typography.mono,
    fontSize: 8,
    letterSpacing: 0.8,
    marginBottom: 5,
  },
  title: {
    fontFamily: typography.displayMedium,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.5,
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    fontSize: 24,
    lineHeight: 28,
  },
  subtitle: {
    fontFamily: typography.body,
    fontSize: 11,
    lineHeight: 17,
  },
  suggestion: {
    minHeight: 43,
    borderRadius: 14,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
  },
  suggestionText: {
    flex: 1,
    fontFamily: typography.bodyMedium,
    fontSize: 11,
  },
  suggestionArrow: {
    fontFamily: typography.bodyMedium,
    fontSize: 17,
  },
  composer: {
    minHeight: 52,
    borderRadius: 17,
    padding: 6,
    paddingLeft: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    minHeight: 38,
    fontFamily: typography.body,
    fontSize: 12,
  },
  sendButton: {
    borderRadius: 13,
    overflow: 'hidden',
  },
  sendGradient: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendIcon: {
    fontFamily: typography.bodyBold,
    fontSize: 18,
  },
  footer: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  footerText: {
    fontFamily: typography.mono,
    fontSize: 7,
    letterSpacing: 0.45,
  },
  responseList: { gap: 7 },
  followUp: {
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  followUpText: { fontFamily: typography.bodyMedium, fontSize: 9, lineHeight: 14 },
  replyPill: {
    borderRadius: 13,
    minHeight: 38,
    paddingHorizontal: 11,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  replyText: { flex: 1, fontFamily: typography.bodyMedium, fontSize: 10, lineHeight: 15 },
  rationale: { fontFamily: typography.body, fontSize: 9, lineHeight: 14 },
  answerCard: { borderRadius: 13, padding: 11, gap: 7 },
  answerText: { fontFamily: typography.body, fontSize: 10, lineHeight: 15 },
  copyAnswer: { alignSelf: 'flex-end' },
  copyAnswerText: { fontFamily: typography.bodyBold, fontSize: 9 },
});
