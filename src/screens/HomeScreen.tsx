import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { ChatMessageRow, type ChatMessage } from '@/components/ChatMessageRow';
import { ChatComposer } from '@/components/ChatComposer';
import { CueCustomIcon, type CueCustomIconName } from '@/components/CueCustomIcon';
import { CueOrb } from '@/components/CueOrb';
import {
  PlusAttachmentSheet,
  type AttachmentAction,
  type CueImageAttachment,
} from '@/components/PlusAttachmentSheet';
import { PressableCard } from '@/components/PressableCard';
import { ServiceStatusBanner } from '@/components/ServiceStatusBanner';
import { ThinkingStatus } from '@/components/ThinkingStatus';
import type { ComposerToolId } from '@/components/ToolsPopoverMenu';
import { type CueFeatureId } from '@/features';
import {
  deleteCueConversation,
  sendCueRequest,
  type CueClientToolCall,
  type CueMode,
  type CueResponse,
  type CueToolMode,
  type CueHistoryItem,
} from '@/services/aiService';
import { getCueErrorMessage } from '@/services/serviceErrors';
import { useCueTheme } from '@/theme/ThemeProvider';
import { tokens } from '@/theme/tokens';

type HomeAction = {
  id: CueFeatureId;
  label: string;
  icon: CueCustomIconName;
  route: '/playground' | '/chat-helper' | '/summarizer' | '/coming-soon';
};

const quickActions: HomeAction[] = [
  { id: 'screen-qa', label: 'Screen Aware', icon: 'screen-scan', route: '/playground' },
  { id: 'chat-rizz', label: 'Chat & Rizz', icon: 'rizz-chat', route: '/chat-helper' },
  { id: 'book-summary', label: 'Summarize', icon: 'book', route: '/summarizer' },
  { id: 'image-qa', label: 'Image & Video Q&A', icon: 'photo', route: '/playground' },
  { id: 'tools', label: 'Tools', icon: 'tools', route: '/coming-soon' },
];

function createMessageId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function responseText(response: CueResponse) {
  if (response.mode === 'summarize') {
    return `TL;DR: ${response.tldr}\n\n${response.bullets.map((bullet) => `• ${bullet}`).join('\n')}`;
  }
  if (response.mode === 'chat_rizz') {
    return `${response.replies.map((reply, index) => `${index + 1}. ${reply}`).join('\n')}\n\n${response.tip}`;
  }
  return response.answer;
}

export default function HomeScreen() {
  const { theme, themeId, toggleTheme } = useCueTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const requestSequence = useRef(0);
  const [prompt, setPrompt] = useState('');
  const [notice, setNotice] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [selectedImage, setSelectedImage] = useState<CueImageAttachment>();
  const [conversationId, setConversationId] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [attachmentSheetVisible, setAttachmentSheetVisible] = useState(false);
  const [activeMode, setActiveMode] = useState<CueToolMode | null>(null);
  const hasConversation = messages.length > 0;
  const hasPrompt = prompt.trim().length > 0;
  const showHero = !hasConversation && !hasPrompt && !selectedImage;
  const isConversationActive = !showHero;
  const shellWidth = Math.min(width, 430);
  const contentWidth = Math.max(
    0,
    shellWidth - insets.left - insets.right - tokens.spacing.screen * 2,
  );
  const actionGap = width < 380 ? tokens.spacing.actionGapCompact : tokens.spacing.sm;
  const actionWidth = Math.max(
    0,
    (contentWidth - actionGap * (quickActions.length - 1)) / quickActions.length,
  );
  const isCompact = width < 380;

  useEffect(() => {
    if (!isConversationActive && !loading) return;
    const frame = requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    return () => cancelAnimationFrame(frame);
  }, [isConversationActive, loading, messages]);

  const openAction = (action: HomeAction) => {
    if (action.route === '/coming-soon') {
      router.push({ pathname: action.route, params: { feature: action.id } });
      return;
    }
    router.push(action.route);
  };

  const selectTool = (tool: ComposerToolId) => {
    if (tool === 'chat-rizz') {
      setActiveMode('chat_rizz');
    } else if (tool === 'screen-qa') {
      setActiveMode('screen_qa');
    } else if (tool === 'summarize') {
      setActiveMode('summarize');
    } else if (tool === 'scene-id') {
      router.push({ pathname: '/coming-soon', params: { feature: 'video-scene' } });
    } else {
      router.push({
        pathname: '/coming-soon',
        params: { feature: tool === 'translate' ? 'translation' : 'song-id' },
      });
    }
  };

  const selectAttachmentAction = (action: AttachmentAction) => {
    if (action === 'deep-thinking') {
      setPrompt('Give me a careful, detailed answer with a concise explanation: ');
      setNotice('');
    } else if (action === 'chat-rizz') {
      router.push('/chat-helper');
    } else if (action === 'web-facts') {
      router.push({ pathname: '/coming-soon', params: { feature: 'quick-launcher' } });
    } else {
      router.push('/summarizer');
    }
  };

  const executeToolCall = (toolCall: CueClientToolCall) => {
    if (toolCall.name === 'capture_or_pick_screen' || toolCall.name === 'open_attachment_sheet') {
      setAttachmentSheetVisible(true);
      return;
    }
    setActiveMode(toolCall.arguments.mode);
  };

  const sendPrompt = async () => {
    const userPrompt = prompt.trim();
    const image = selectedImage;
    if (loading) return;
    if (!userPrompt && !image) {
      setNotice('Add a question and choose a Cue tool to get started.');
      return;
    }
    const submittedPrompt =
      userPrompt || 'Describe this image and note the most important visible details.';
    const requestMode: CueMode = image
      ? /\b(summarize|summary|summarise|tl;dr|key takeaways)\b/i.test(submittedPrompt)
        ? 'summarize'
        : 'screen_qa'
      : activeMode === 'live_playground'
        ? 'screen_qa'
        : activeMode ?? 'assistant';

    const history: CueHistoryItem[] = messages.map(({ role, content }) => ({ role, content }));
    const userMessage: ChatMessage = {
      id: createMessageId(),
      role: 'user',
      content: submittedPrompt,
      ...(image ? { imageUri: image.uri } : {}),
      createdAt: new Date(),
    };
    const requestId = ++requestSequence.current;
    const startedAt = Date.now();
    setMessages((current) => [...current, userMessage]);
    setPrompt('');
    setSelectedImage(undefined);
    setNotice('');
    setLoading(true);

    try {
      const result = await sendCueRequest({
        mode: requestMode,
        userPrompt: submittedPrompt,
        ...(image ? { imageBase64: image.base64 } : {}),
        conversationId,
        history,
      });
      if (requestSequence.current !== requestId) return;
      result.toolCalls.forEach(executeToolCall);
      const assistantMessage: ChatMessage = {
        id: createMessageId(),
        role: 'assistant',
        content: responseText(result.response),
        thinkingDurationSeconds: Math.round((Date.now() - startedAt) / 1000),
        createdAt: new Date(),
      };
      setMessages((current) => [...current, assistantMessage]);
      setConversationId(result.conversationId);
      if (result.persistenceWarning) setNotice(result.persistenceWarning);
    } catch (error: unknown) {
      if (requestSequence.current === requestId) setNotice(getCueErrorMessage(error));
    } finally {
      if (requestSequence.current === requestId) setLoading(false);
    }
  };

  const copyAnswer = async (answer: string) => {
    try {
      const copied = await Clipboard.setStringAsync(answer);
      if (!copied) throw new Error('Clipboard access is unavailable.');
      setNotice('Copied Cue’s answer.');
    } catch (error: unknown) {
      setNotice(getCueErrorMessage(error));
    }
  };

  const startNewChat = () => {
    const savedConversationId = conversationId;
    const resetId = ++requestSequence.current;
    setMessages([]);
    setPrompt('');
    setSelectedImage(undefined);
    setActiveMode(null);
    setAttachmentSheetVisible(false);
    setConversationId(undefined);
    setLoading(false);
    setNotice('');
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    if (!savedConversationId) return;

    void deleteCueConversation(savedConversationId).catch((error: unknown) => {
      if (requestSequence.current === resetId) {
        setNotice(
          `Chat reset here, but its saved copy could not be deleted: ${getCueErrorMessage(error)}`,
        );
      }
    });
  };

  const composerNoticeIsInfo =
    notice.startsWith('Copied') ||
    notice.startsWith('Response received') ||
    notice.startsWith('Image attached');

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.topBar}>
          <PressableCard
            accessibilityRole="button"
            accessibilityLabel="New chat"
            onPress={startNewChat}
            style={[styles.topIcon, { backgroundColor: theme.surfacePill, borderColor: theme.borderSubtle }]}>
            <View style={styles.topIconInner}>
              <CueCustomIcon name="new-chat" size={19} color={theme.textPrimary} />
            </View>
          </PressableCard>
          <PressableCard
            accessibilityRole="button"
            accessibilityLabel={`Switch to ${theme.mode === 'dark' ? 'light' : 'dark'} appearance`}
            accessibilityHint={themeId === 'system' ? 'System appearance is currently active' : undefined}
            onPress={() => {
              void toggleTheme().catch((error: unknown) => {
                setNotice(error instanceof Error ? error.message : 'Could not change appearance.');
              });
            }}
            style={[styles.topIcon, { backgroundColor: theme.surfacePill, borderColor: theme.borderSubtle }]}>
            <View style={styles.topIconInner}>
              <Ionicons
                name={theme.mode === 'dark' ? 'sunny-outline' : 'moon-outline'}
                size={19}
                color={theme.textPrimary}
              />
            </View>
          </PressableCard>
          <PressableCard
            accessibilityRole="button"
            accessibilityLabel="Account and sign-in"
            onPress={() => router.push('/profile')}
            style={[styles.topIcon, { backgroundColor: theme.surfacePill, borderColor: theme.borderSubtle }]}>
            <View style={styles.topIconInner}>
              <Ionicons name="person-circle-outline" size={20} color={theme.textPrimary} />
            </View>
          </PressableCard>
          <PressableCard
            accessibilityRole="button"
            accessibilityLabel="Explore Cue features"
            onPress={() => router.push('/explore')}
            style={[styles.topIcon, { backgroundColor: theme.surfacePill, borderColor: theme.borderSubtle }]}>
            <View style={styles.topIconInner}>
              <CueCustomIcon name="explore" size={19} color={theme.textPrimary} />
            </View>
          </PressableCard>
        </View>

        <KeyboardAvoidingView
          style={styles.keyboardLayout}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            ref={scrollRef}
            style={styles.scroll}
            contentContainerStyle={[
              styles.chatContent,
              showHero ? styles.emptyChatContent : styles.activeChatContent,
            ]}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => {
              if (isConversationActive || loading) scrollRef.current?.scrollToEnd({ animated: true });
            }}
            showsVerticalScrollIndicator={false}>
            {showHero ? (
              <Animated.View
                entering={FadeIn.duration(240)}
                exiting={FadeOut.duration(180)}
                style={styles.hero}>
                <View style={styles.orbStage}>
                  <CueOrb
                    mood="idle"
                    size={isCompact ? 88 : 94}
                    accessibilityLabel="Cue, your all-in-one AI assistant"
                  />
                </View>
                <View style={styles.greeting}>
                  <Text
                    style={[
                      styles.headline,
                      { color: theme.textPrimary, fontSize: isCompact ? 30 : 34 },
                    ]}>
                    Hi! I&apos;m <Text style={{ color: theme.accentPrimary }}>Cue</Text>
                  </Text>
                  <View style={[styles.headlineAccent, { backgroundColor: theme.accentPrimary }]} />
                </View>
                <View style={[styles.actionsRow, { columnGap: actionGap }]}>
                  {quickActions.map((action, index) => (
                    <PressableCard
                      key={action.id}
                      accessibilityRole="button"
                      accessibilityLabel={action.label}
                      onPress={() => openAction(action)}
                      style={[styles.actionItem, { width: actionWidth }]}>
                      <View style={styles.actionInner}>
                        <CueCustomIcon
                          name={action.icon}
                          size={20}
                          color={
                            index === quickActions.length - 1
                              ? theme.textSecondary
                              : tokens.ai.sapphireCore
                          }
                        />
                        <Text
                          numberOfLines={2}
                          style={[styles.actionLabel, { color: theme.textSecondary }]}>
                          {action.label}
                        </Text>
                      </View>
                    </PressableCard>
                  ))}
                </View>
              </Animated.View>
            ) : (
              <View style={styles.messages}>
                {messages.map((message) => (
                  <ChatMessageRow
                    key={message.id}
                    message={message}
                    onCopy={
                      message.role === 'assistant' ? (value) => void copyAnswer(value) : undefined
                    }
                  />
                ))}
                {loading ? <ThinkingStatus /> : null}
              </View>
            )}
          </ScrollView>

          <View style={styles.composerDock}>
            {notice ? (
              <ServiceStatusBanner
                message={notice}
                tone={composerNoticeIsInfo ? 'info' : 'error'}
              />
            ) : null}
            <ChatComposer
              value={prompt}
              selectedImageUri={selectedImage?.uri}
              loading={loading}
              activeMode={activeMode}
              onClearMode={() => setActiveMode(null)}
              onChangeText={(value) => {
                setPrompt(value);
                setNotice('');
              }}
              onSubmit={() => void sendPrompt()}
              onPressAttachment={() => setAttachmentSheetVisible(true)}
              onPressVoice={() =>
                router.push({ pathname: '/coming-soon', params: { feature: 'tools' } })
              }
              onRemoveImage={() => setSelectedImage(undefined)}
              onSelectTool={selectTool}
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
      <PlusAttachmentSheet
        visible={attachmentSheetVisible}
        selectedImageUri={selectedImage?.uri}
        onClose={() => setAttachmentSheetVisible(false)}
        onSelectImage={(image) => {
          setSelectedImage(image);
          setNotice('Image attached. Ask a question or send it for a description.');
          setAttachmentSheetVisible(false);
        }}
        onAction={selectAttachmentAction}
      />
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
    paddingHorizontal: tokens.spacing.screen,
  },
  topBar: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topIcon: {
    width: 42,
    height: 42,
    borderWidth: tokens.spacing.hairline,
    borderRadius: tokens.radius.pill,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  topIconInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyboardLayout: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  chatContent: {
    flexGrow: 1,
    paddingTop: tokens.spacing.md,
    paddingBottom: tokens.spacing.lg,
  },
  emptyChatContent: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeChatContent: {
    justifyContent: 'flex-end',
  },
  hero: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbStage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  greeting: {
    alignItems: 'center',
    marginBottom: tokens.spacing.xl,
  },
  headline: {
    fontFamily: tokens.typography.fontFamily.display,
    lineHeight: 42,
    letterSpacing: tokens.typography.letterSpacing.display,
  },
  headlineAccent: {
    width: 72,
    height: 3,
    borderRadius: 2,
    marginTop: 5,
  },
  actionsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 4,
  },
  actionItem: {
    minWidth: 0,
    flexShrink: 1,
  },
  actionInner: {
    flex: 1,
    alignItems: 'center',
    gap: 7,
    paddingVertical: 4,
  },
  actionLabel: {
    minHeight: 26,
    width: '100%',
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: 10,
    lineHeight: 13,
    textAlign: 'center',
  },
  messages: {
    width: '100%',
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  composerDock: {
    paddingTop: 8,
    paddingBottom: 10,
    gap: tokens.spacing.sm,
    zIndex: 2,
  },
});
