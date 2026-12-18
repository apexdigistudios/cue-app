import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ServiceStatusBanner } from '@/components/ServiceStatusBanner';
import { UtipalLogoMark } from '@/components/UtipalLogoMark';
import {
  sendCueRequest,
  type CueResponse,
  type CueTone,
} from '@/services/aiService';
import { getCueErrorMessage } from '@/services/serviceErrors';
import { useCueTheme } from '@/theme/ThemeProvider';
import { tokens } from '@/theme/tokens';
import { typography } from '@/theme/typography';

type QuickToolScreenProps = {
  mode: 'chat' | 'summarize';
};

const tones: { id: CueTone; label: string }[] = [
  { id: 'smooth_rizz', label: 'Smooth / Rizz' },
  { id: 'witty', label: 'Witty' },
  { id: 'direct', label: 'Direct' },
  { id: 'warm', label: 'Warm' },
];

export function QuickToolScreen({ mode }: QuickToolScreenProps) {
  const { theme } = useCueTheme();
  const [input, setInput] = useState('');
  const [tone, setTone] = useState<CueTone>('smooth_rizz');
  const [response, setResponse] = useState<CueResponse>();
  const [conversationId, setConversationId] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const isChat = mode === 'chat';
  const heroIcon = isChat ? 'chatbubble-ellipses-outline' : 'reader-outline';
  const heroTint = isChat ? tokens.ai.toolTints.reply : tokens.ai.toolTints.summarize;
  const heroTintSurface = isChat
    ? tokens.ai.toolTintSurfaces.reply
    : tokens.ai.toolTintSurfaces.summarize;
  const title = isChat ? 'Chat & Rizz Helper' : 'Quick Summarizer';
  const run = async () => {
    if (loading) return;
    if (!input.trim()) {
      setError(isChat ? 'Paste the message you want help replying to.' : 'Paste text to summarize.');
      return;
    }
    setError('');
    setNotice('');
    setResponse(undefined);
    setLoading(true);
    try {
      const result = await sendCueRequest({
        mode: isChat ? 'chat_rizz' : 'summarize',
        userPrompt: isChat
          ? 'Suggest three reply options for the message on screen.'
          : 'Summarize the provided text into a TL;DR and key takeaways.',
        screenText: input.trim(),
        ...(isChat ? { tone } : {}),
        conversationId,
      });
      setResponse(result.response);
      setConversationId(result.conversationId);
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
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.replace('/');
            }}
            style={[styles.backButton, { backgroundColor: theme.surfaceElevated }]}>
            <Ionicons name="chevron-back" size={21} color={theme.textPrimary} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>{title}</Text>
            <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
              A small interactive preview
            </Text>
          </View>
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.heroRow}>
            <View style={[styles.heroIcon, { backgroundColor: heroTintSurface }]}>
              <Ionicons name={heroIcon} size={28} color={heroTint} />
            </View>
            <View style={styles.heroCopy}>
              <Text style={[styles.eyebrow, { color: theme.accentPrimary }]}>
                {isChat ? 'FIND YOUR WORDS' : 'GET THE MAIN IDEA'}
              </Text>
              <Text style={[styles.promptTitle, { color: theme.textPrimary }]}>
                {isChat ? 'What are you replying to?' : 'What would you like to understand?'}
              </Text>
            </View>
          </View>
          <Text style={[styles.description, { color: theme.textSecondary }]}>
            {isChat
              ? 'Paste the message or conversation context and Utipal will create three reply options in your chosen tone.'
              : 'Paste an article, passage, or excerpt to get a concise TL;DR and structured key takeaways.'}
          </Text>
          <TextInput
            accessibilityLabel={isChat ? 'Paste the message to reply to' : 'Paste text to summarize'}
            multiline
            textAlignVertical="top"
            placeholder={
              isChat ? 'Paste the message or describe the situation…' : 'Paste an article or excerpt…'
            }
            placeholderTextColor={theme.textPlaceholder}
            value={input}
            onChangeText={(value) => {
              setInput(value);
              setResponse(undefined);
              setError('');
              setNotice('');
            }}
            style={[
              styles.input,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.borderSubtle,
                color: theme.textPrimary,
              },
            ]}
          />
          {isChat ? (
            <View style={styles.tones}>
              {tones.map((item) => {
                const selected = tone === item.id;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setTone(item.id)}
                    style={[
                      styles.tone,
                      {
                        backgroundColor: selected ? theme.accentPrimary : theme.surface,
                        borderColor: selected ? theme.accentPrimary : theme.borderSubtle,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.toneText,
                        { color: selected ? tokens.ai.onAccent : theme.textSecondary },
                      ]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={loading}
            onPress={() => void run()}
            style={[styles.runButton, loading ? styles.disabled : null]}>
            <LinearGradient
              colors={[theme.accentPrimary, theme.accentSecondary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.runGradient}>
              {loading ? (
                <UtipalLogoMark animated state="thinking" size={24} />
              ) : (
                <Ionicons name="sparkles-outline" size={16} color={tokens.ai.onAccent} />
              )}
              <Text style={styles.runText}>
                {loading ? 'Utipal is thinking…' : isChat ? 'Generate reply ideas' : 'Summarize with Utipal'}
              </Text>
            </LinearGradient>
          </Pressable>

          {response ? (
            <View style={styles.results}>
              <Text style={[styles.resultHeading, { color: theme.textPrimary }]}>
                {isChat ? 'Reply ideas' : 'Summary'}
              </Text>
              {response.mode === 'chat_rizz' ? (
                <>
                  {response.replies.map((reply, index) => (
                  <View
                    key={reply}
                    style={[
                      styles.resultCard,
                      { backgroundColor: theme.surfaceElevated, borderColor: theme.borderSubtle },
                    ]}>
                    <View style={styles.resultTop}>
                      <Text style={[styles.resultLabel, { color: theme.accentPrimary }]}>
                        OPTION 0{index + 1}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Copy reply option ${index + 1}`}
                        onPress={() => void copyText(reply)}>
                        <Ionicons name="copy-outline" size={15} color={theme.accentPrimary} />
                      </Pressable>
                    </View>
                      <Text selectable style={[styles.resultText, { color: theme.textPrimary }]}>
                      {reply}
                    </Text>
                  </View>
                  ))}
                  <Text style={[styles.rationale, { color: theme.textSecondary }]}>
                    {response.tip}
                  </Text>
                </>
              ) : response.mode === 'summarize' ? (
                <View
                  style={[
                    styles.resultCard,
                    { backgroundColor: theme.surfaceElevated, borderColor: theme.borderSubtle },
                  ]}>
                  <View style={styles.resultTop}>
                    <Text style={[styles.resultLabel, { color: theme.accentPrimary }]}>
                      TL;DR
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Copy summary"
                      onPress={() =>
                        void copyText(
                          `${response.tldr}\n\n${response.bullets.map((item) => `• ${item}`).join('\n')}`,
                        )
                      }>
                      <Ionicons name="copy-outline" size={15} color={theme.accentPrimary} />
                    </Pressable>
                  </View>
                  <Text selectable style={[styles.resultText, { color: theme.textPrimary }]}>
                    {response.tldr}
                  </Text>
                  <Text style={[styles.resultLabel, styles.takeawayLabel, { color: theme.accentPrimary }]}>
                    KEY TAKEAWAYS
                  </Text>
                  {response.bullets.map((item) => (
                    <Text key={item} style={[styles.resultText, { color: theme.textPrimary }]}>
                      {'• '}{item}
                    </Text>
                  ))}
                </View>
              ) : (
                <Text style={[styles.resultText, { color: theme.textPrimary }]}>
                  Utipal returned a response for a different mode.
                </Text>
              )}
            </View>
          ) : null}
          {error ? <ServiceStatusBanner message={error} /> : null}
          {notice ? <ServiceStatusBanner tone="info" message={notice} /> : null}
          <View style={[styles.disclaimer, { backgroundColor: theme.surface }]}>
            <Ionicons name="information-circle-outline" size={16} color={theme.accentPrimary} />
            <Text style={[styles.disclaimerText, { color: theme.textSecondary }]}>
              Your text is sent securely to Utipal’s configured AI provider for processing.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    paddingHorizontal: 20,
  },
  header: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCopy: {
    flex: 1,
  },
  headerTitle: {
    fontFamily: typography.displayMedium,
    fontSize: 16,
  },
  headerSubtitle: {
    fontFamily: typography.body,
    fontSize: 9,
    marginTop: 2,
  },
  content: {
    paddingTop: 20,
    paddingBottom: 30,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  heroIcon: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: tokens.spacing.hairline,
    borderColor: tokens.colors.effects.glassBorderLight,
    borderRadius: tokens.radius.lg,
    borderCurve: 'continuous',
  },
  heroCopy: {
    flex: 1,
  },
  eyebrow: {
    fontFamily: typography.mono,
    fontSize: 8,
    letterSpacing: 0.7,
    marginBottom: 5,
  },
  promptTitle: {
    fontFamily: typography.displayMedium,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.4,
  },
  description: {
    fontFamily: typography.body,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 17,
    marginBottom: 12,
  },
  tones: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 8 },
  tone: {
    minHeight: 32,
    borderWidth: 1,
    borderRadius: 16,
    borderCurve: 'continuous',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  toneText: { fontFamily: typography.bodyMedium, fontSize: 13 },
  input: {
    minHeight: 156,
    maxHeight: 320,
    borderWidth: 1,
    borderRadius: 18,
    borderCurve: 'continuous',
    padding: 14,
    fontFamily: typography.body,
    fontSize: 15,
    lineHeight: 22,
  },
  runButton: {
    alignSelf: 'flex-start',
    borderRadius: 15,
    borderCurve: 'continuous',
    overflow: 'hidden',
    marginTop: 12,
  },
  disabled: { opacity: 0.65 },
  runGradient: {
    minHeight: 43,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 15,
  },
  runText: {
    color: tokens.ai.onAccent,
    fontFamily: typography.bodyBold,
    fontSize: 13,
  },
  results: {
    gap: 9,
    marginTop: 23,
  },
  resultHeading: {
    fontFamily: typography.displayMedium,
    fontSize: 16,
    marginBottom: 2,
  },
  resultCard: {
    borderWidth: 1,
    borderRadius: 17,
    borderCurve: 'continuous',
    padding: 13,
  },
  resultTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  resultLabel: {
    fontFamily: typography.mono,
    fontSize: 11,
    letterSpacing: 0.55,
  },
  resultText: {
    fontFamily: typography.bodyMedium,
    fontSize: 14,
    lineHeight: 21,
  },
  rationale: { fontFamily: typography.body, fontSize: 13, lineHeight: 19 },
  takeawayLabel: { marginTop: 13 },
  disclaimer: {
    borderRadius: 14,
    borderCurve: 'continuous',
    paddingHorizontal: 11,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 17,
  },
  disclaimerText: {
    flex: 1,
    fontFamily: typography.body,
    fontSize: 13,
    lineHeight: 18,
  },
});
