import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { captureScreen } from 'react-native-view-shot';

import { ChatMessageRow, type ChatMessage } from '@/components/ChatMessageRow';
import { ChatComposer } from '@/components/ChatComposer';
import { CueSideDrawer } from '@/components/CueSideDrawer';
import { MediaPreviewModal, type MediaPreviewSource } from '@/components/MediaPreviewModal';
import {
  PlusAttachmentSheet,
  type AttachmentAction,
  type CueImageAttachment,
} from '@/components/PlusAttachmentSheet';
import { PressableCard } from '@/components/PressableCard';
import { ServiceStatusBanner } from '@/components/ServiceStatusBanner';
import { ThinkingStatus } from '@/components/ThinkingStatus';
import { UtipalLogoMark } from '@/components/UtipalLogoMark';
import {
  sendCueRequest,
  type CueClientToolCall,
  type CueMode,
  type CueResponse,
  type CueToolMode,
  type CueHistoryItem,
} from '@/services/aiService';
import {
  createLocalConversationId,
  loadCueConversation,
  saveLocalCueConversation,
  type StoredChatMessage,
} from '@/services/chatHistory';
import { getCueErrorMessage } from '@/services/serviceErrors';
import { useChatHandoff } from '@/state/ChatHandoffContext';
import { useCueTheme } from '@/theme/ThemeProvider';
import { SCROLL_CONFIG } from '@/theme/motion';
import { cueTools, type CueToolId } from '@/tools';
import { tokens } from '@/theme/tokens';

type HomeAction = {
  label: string;
  tool?: CueToolId;
};

const quickActions: HomeAction[] = [
  { label: 'Explain View', tool: 'explain' },
  { label: 'Reply Helper', tool: 'reply-helper' },
  { label: 'Summarize', tool: 'summarize' },
  { label: 'Translate', tool: 'translate' },
  { label: 'All Tools' },
];

function createMessageId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function currentTimeMs() {
  return Date.now();
}

function responseText(response: CueResponse) {
  if (response.mode === 'summarize') {
    return `## TL;DR\n${response.tldr}\n\n## Key takeaways\n${response.bullets
      .map((bullet) => `- ${bullet}`)
      .join('\n')}`;
  }
  if (response.mode === 'chat_rizz') {
    return `${response.replies.map((reply, index) => `${index + 1}. ${reply}`).join('\n')}\n\n**Utipal’s tip:** ${response.tip}`;
  }
  return response.answer;
}

function createHistory(messages: ChatMessage[]): CueHistoryItem[] {
  const recentMessages = messages.slice(-20);
  const imageMessages = new Set<string>();
  let retainedImageCharacters = 0;
  for (let index = recentMessages.length - 1; index >= 0; index -= 1) {
    const message = recentMessages[index];
    if (
      message.role !== 'user' ||
      !message.imageBase64 ||
      retainedImageCharacters + message.imageBase64.length > 6_000_000
    ) {
      continue;
    }
    imageMessages.add(message.id);
    retainedImageCharacters += message.imageBase64.length;
  }
  return recentMessages.map((message) => ({
    role: message.role,
    content: message.content,
    ...(message.hasImage || message.imageUri || message.imageBase64
      ? { hasImage: true }
      : {}),
    ...(imageMessages.has(message.id) && message.imageBase64
      ? { imageBase64: message.imageBase64 }
      : {}),
  }));
}

export default function HomeScreen() {
  const { theme } = useCueTheme();
  const { subscribeToHandoff } = useChatHandoff();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const nearBottomRef = useRef(true);
  const requestSequence = useRef(0);
  const [prompt, setPrompt] = useState('');
  const [notice, setNotice] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [selectedImage, setSelectedImage] = useState<CueImageAttachment>();
  const [conversationId, setConversationId] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const captureInProgress = useRef(false);
  const [attachmentSheetVisible, setAttachmentSheetVisible] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [previewImage, setPreviewImage] = useState<{
    uri: string;
    base64?: string;
    width?: number;
    height?: number;
    source: MediaPreviewSource;
  }>();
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
    const unsubscribe = subscribeToHandoff((handoff) => {
      const firstUserIndex = handoff.history.findIndex((item) => item.role === 'user');
      const userMode =
        handoff.activeToolId === 'reply-helper'
          ? 'chat_rizz'
          : handoff.activeToolId === 'summarize'
            ? 'summarize'
            : 'screen_qa';
      const nextMessages: ChatMessage[] = handoff.history.map((item, index) => {
        const screenUri =
          index === firstUserIndex ? handoff.screenUri ?? undefined : undefined;
        const imageBase64 = item.imageBase64 ?? screenUri;
        return {
          id: createMessageId(),
          role: item.role,
          content: item.content,
          ...(item.hasImage || imageBase64 ? { hasImage: true } : {}),
          ...(imageBase64 ? { imageBase64 } : {}),
          ...(screenUri ? { imageSource: 'screen-capture' as const } : {}),
          ...(screenUri
            ? { imageUri: screenUri }
            : imageBase64?.startsWith('data:image/')
              ? { imageUri: imageBase64 }
              : {}),
          ...(item.role === 'user' && index === firstUserIndex ? { mode: userMode } : {}),
          createdAt: new Date(),
        };
      });
      const hasScreenMessage = nextMessages.some(
        (message) => message.imageUri === handoff.screenUri,
      );

      nearBottomRef.current = true;
      setMessages(nextMessages);
      setPrompt(handoff.draft);
      setSelectedImage(
        handoff.screenUri && !hasScreenMessage
          ? {
              uri: handoff.screenUri,
              base64: handoff.screenUri,
              width: Math.min(width, 430),
              height: Math.max(1, Math.round(width * 1.8)),
              source: 'screen-capture',
            }
          : undefined,
      );
      setConversationId(handoff.conversationId);
      setActiveMode(null);
      setNotice('');
    });
    return unsubscribe;
  }, [subscribeToHandoff, width]);

  useEffect(() => {
    if (!isConversationActive && !loading) return;
    if (!nearBottomRef.current) return;
    const frame = requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    return () => cancelAnimationFrame(frame);
  }, [isConversationActive, loading, messages.length]);

  const selectAttachmentAction = (action: AttachmentAction) => {
    if (action === 'deep-thinking') {
      void runTool('explain');
    } else if (action === 'chat-rizz') {
      void runTool('reply-helper');
    } else if (action === 'web-facts') {
      void runTool('fact-check');
    } else {
      void runTool('extract-text');
    }
  };

  const executeToolCall = (toolCall: CueClientToolCall) => {
    if (toolCall.name === 'capture_or_pick_screen' || toolCall.name === 'open_attachment_sheet') {
      setAttachmentSheetVisible(true);
      return;
    }
    setActiveMode(toolCall.arguments.mode);
  };

  const sendPrompt = async (override?: {
    userPrompt: string;
    image?: CueImageAttachment;
    mode?: CueMode;
    editedMessage?: ChatMessage;
    previousMessages?: ChatMessage[];
  }) => {
    const userPrompt = override?.userPrompt.trim() ?? prompt.trim();
    const image = override?.editedMessage ? undefined : override?.image ?? selectedImage;
    const previousMessages = override?.previousMessages ?? messages;
    const editedImageUri = override?.editedMessage?.imageUri;
    const editedImageBase64 =
      override?.editedMessage?.imageBase64 ??
      (editedImageUri?.startsWith('data:image/') ? editedImageUri : undefined);
    const imageUri = image?.uri ?? editedImageUri;
    const imageBase64 = image?.base64 ?? editedImageBase64;
    if (loading || capturing) return;
    if (!userPrompt && !image) {
      setNotice('Add a question and choose a Utipal tool to get started.');
      return;
    }
    const submittedPrompt =
      userPrompt || 'Describe this image and note the most important visible details.';
    const requestMode: CueMode = override?.mode ?? override?.editedMessage?.mode ?? (image || imageBase64
      ? /\b(summarize|summary|summarise|tl;dr|key takeaways)\b/i.test(submittedPrompt)
        ? 'summarize'
        : 'screen_qa'
      : activeMode === 'live_playground'
        ? 'screen_qa'
        : activeMode ?? 'assistant');

    const history = createHistory(previousMessages);
    const userMessage: ChatMessage = override?.editedMessage
      ? {
          ...override.editedMessage,
          content: submittedPrompt,
          mode: requestMode,
          ...(imageUri ? { imageUri } : {}),
          ...(imageBase64 ? { imageBase64, hasImage: true } : {}),
          ...(imageUri ? { imageSource: image?.source ?? override.editedMessage.imageSource } : {}),
          createdAt: new Date(),
        }
      : {
          id: createMessageId(),
          role: 'user',
          content: submittedPrompt,
          mode: requestMode,
          ...(imageUri ? { imageUri } : {}),
          ...(imageBase64 ? { imageBase64, hasImage: true } : {}),
          ...(imageUri
            ? {
                imageSource:
                  image?.source ?? (imageUri.startsWith('data:image/') ? 'screen-capture' : 'upload'),
              }
            : {}),
          createdAt: new Date(),
        };
    const requestId = ++requestSequence.current;
    const startedAt = currentTimeMs();
    setMessages([...previousMessages, userMessage]);
    setPrompt('');
    setSelectedImage(undefined);
    setNotice('');
    setLoading(true);

    try {
      const result = await sendCueRequest({
        mode: requestMode,
        userPrompt: submittedPrompt,
        ...(imageBase64 ? { imageBase64 } : {}),
        conversationId,
        ...(!override?.editedMessage ? { clientMessageId: userMessage.id } : {}),
        ...(override?.editedMessage ? { replaceFromMessageId: override.editedMessage.id } : {}),
        history,
      });
      if (requestSequence.current !== requestId) return;
      result.toolCalls.forEach(executeToolCall);
      const assistantMessage: ChatMessage = {
        id: createMessageId(),
        role: 'assistant',
        content: responseText(result.response),
        thinkingDurationSeconds: Math.round((currentTimeMs() - startedAt) / 1000),
        createdAt: new Date(),
      };
      const completedMessages = [...previousMessages, userMessage, assistantMessage];
      const nextConversationId = result.conversationId ?? conversationId ?? createLocalConversationId();
      setMessages(completedMessages);
      setConversationId(nextConversationId);
      if (result.persistenceWarning) setNotice(result.persistenceWarning);
      try {
        await saveLocalCueConversation({
          id: nextConversationId,
          title: userPrompt.slice(0, 100) || 'Utipal conversation',
          mode: requestMode,
          updatedAt: assistantMessage.createdAt.toISOString(),
          messages: completedMessages.map((message): StoredChatMessage => ({
            id: message.id,
            role: message.role,
            content: message.content,
            createdAt: message.createdAt.toISOString(),
            ...(message.imageUri ? { imageUri: message.imageUri } : {}),
            ...(message.hasImage || message.imageUri || message.imageBase64
              ? { hasImage: true }
              : {}),
            ...(message.mode ? { mode: message.mode } : {}),
            ...(message.thinkingDurationSeconds !== undefined
              ? { thinkingDurationSeconds: message.thinkingDurationSeconds }
              : {}),
          })),
        });
      } catch (error: unknown) {
        setNotice(`Utipal replied, but could not save this chat on the device: ${getCueErrorMessage(error)}`);
      }
    } catch (error: unknown) {
      if (requestSequence.current === requestId) setNotice(getCueErrorMessage(error));
    } finally {
      if (requestSequence.current === requestId) setLoading(false);
    }
  };

  const captureVisibleScreen = async (): Promise<CueImageAttachment> => {
    try {
      const dataUri = await captureScreen({
        format: 'jpg',
        quality: 0.55,
        width: Math.min(width, 430),
        result: 'data-uri',
      });
      if (!dataUri.startsWith('data:image/')) {
        throw new Error('The screen capture did not produce an image.');
      }
      return {
        uri: dataUri,
        base64: dataUri,
        width: Math.min(width, 430),
        height: Math.max(1, Math.round(width * 1.8)),
        source: 'screen-capture',
      };
    } catch {
      setNotice('Utipal could not capture this app screen. Choose a screenshot or image instead.');
      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        base64: true,
        quality: 0.75,
        selectionLimit: 1,
      });
      if (pickerResult.canceled) {
        throw new Error('No image was selected, so the tool task was cancelled.');
      }
      const asset = pickerResult.assets[0];
      if (!asset?.base64) {
        throw new Error('The selected image could not be read. Please choose another one.');
      }
      return {
        uri: asset.uri,
        base64: asset.base64,
        width: asset.width,
        height: asset.height,
      };
    }
  };

  const runTool = async (
    toolId: CueToolId,
    extraPrompt?: string,
    imageOverride?: CueImageAttachment,
  ) => {
    if (loading || captureInProgress.current) return;
    const tool = cueTools.find((item) => item.id === toolId);
    if (!tool) {
      setNotice('Utipal could not open that tool.');
      return;
    }
    const captureRequestId = ++requestSequence.current;
    captureInProgress.current = true;
    setCapturing(true);
    setNotice(
      imageOverride ?? selectedImage
        ? `Using the image you attached for ${tool.title}…`
        : `Capturing the visible Utipal screen for ${tool.title}…`,
    );
    setActiveMode(
      tool.mode === 'chat_rizz' || tool.mode === 'screen_qa' || tool.mode === 'summarize'
        ? tool.mode
        : null,
    );
    try {
      await new Promise((resolve) => setTimeout(resolve, 120));
      const image = imageOverride ?? selectedImage ?? await captureVisibleScreen();
      if (requestSequence.current !== captureRequestId) return;
      setSelectedImage(image);
      setNotice(`Snapshot added to chat. Utipal is running ${tool.title}…`);
      captureInProgress.current = false;
      setCapturing(false);
      const requestPrompt = extraPrompt ?? prompt.trim();
      const taskPrompt = requestPrompt
        ? `${tool.prompt}\n\nPlease also follow this request: ${requestPrompt}`
        : tool.prompt;
      await sendPrompt({ userPrompt: taskPrompt, image, mode: tool.mode });
    } catch (cause: unknown) {
      if (requestSequence.current === captureRequestId) {
        setNotice(getCueErrorMessage(cause));
      }
    } finally {
      if (requestSequence.current === captureRequestId) {
        captureInProgress.current = false;
        setCapturing(false);
      }
    }
  };

  const stopCurrentRequest = () => {
    requestSequence.current += 1;
    captureInProgress.current = false;
    setCapturing(false);
    setLoading(false);
    setNotice('Response stopped.');
  };

  const openConversation = async (id: string) => {
    const conversation = await loadCueConversation(id);
    requestSequence.current += 1;
    nearBottomRef.current = true;
    captureInProgress.current = false;
    setCapturing(false);
    captureInProgress.current = false;
    setCapturing(false);
    setMessages(
      conversation.messages.map((message) => ({
        ...message,
        createdAt: new Date(message.createdAt),
      })),
    );
    setConversationId(conversation.id);
    setPrompt('');
    setSelectedImage(undefined);
    setActiveMode(null);
    setLoading(false);
    setNotice('');
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: false }));
  };

  const copyAnswer = async (answer: string) => {
    try {
      const copied = await Clipboard.setStringAsync(answer);
      if (!copied) throw new Error('Clipboard access is unavailable.');
      setNotice('Copied Utipal’s answer.');
      return true;
    } catch (error: unknown) {
      setNotice(getCueErrorMessage(error));
      return false;
    }
  };

  const resendEditedMessage = async (message: ChatMessage, content: string) => {
    if (loading || capturing) return;
    const messageIndex = messages.findIndex((item) => item.id === message.id);
    if (messageIndex < 0) {
      setNotice('That message is no longer in this conversation.');
      return;
    }
    if (
      message.hasImage &&
      !message.imageBase64 &&
      !message.imageUri?.startsWith('data:image/')
    ) {
      setNotice('This saved image is unavailable. Attach it again before editing this message.');
      return;
    }
    await sendPrompt({
      userPrompt: content,
      mode: message.mode ?? 'assistant',
      editedMessage: { ...message, content },
      previousMessages: messages.slice(0, messageIndex),
    });
  };

  const startNewChat = () => {
    requestSequence.current += 1;
    nearBottomRef.current = true;
    setMessages([]);
    setPrompt('');
    setSelectedImage(undefined);
    setActiveMode(null);
    setAttachmentSheetVisible(false);
    setConversationId(undefined);
    setLoading(false);
    setNotice('');
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const composerNoticeIsInfo =
    notice.startsWith('Copied') ||
    notice.startsWith('Response received') ||
    notice.startsWith('Image attached') ||
    notice.startsWith('Capturing') ||
    notice.startsWith('Snapshot added') ||
    notice.startsWith('Response stopped') ||
    notice.startsWith('📝') ||
    notice.startsWith('🔍') ||
    notice.startsWith('🌐') ||
    notice.startsWith('✅') ||
    notice.startsWith('⚡') ||
    notice.startsWith('📄') ||
    notice.startsWith('🎯') ||
    notice.startsWith('This chat is saved');

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.topBar}>
          <View style={styles.topBarLeading}>
            <PressableCard
              accessibilityRole="button"
              accessibilityLabel="Open Utipal navigation"
              onPress={() => setDrawerVisible(true)}
              style={[styles.topIcon, { backgroundColor: theme.surfacePill, borderColor: theme.borderSubtle }]}>
              <View style={styles.topIconInner}>
                <Ionicons name="menu-outline" size={21} color={theme.textPrimary} />
              </View>
            </PressableCard>
            <UtipalLogoMark size={24} color={theme.textPrimary} />
          </View>
          <PressableCard
            accessibilityRole="button"
            accessibilityLabel="Open iPhone Playground"
            onPress={() => router.push('/playground')}
            style={[styles.topIcon, { backgroundColor: theme.surfacePill, borderColor: theme.borderSubtle }]}>
            <View style={styles.topIconInner}>
              <Ionicons name="phone-portrait-outline" size={19} color={theme.textPrimary} />
            </View>
          </PressableCard>
          <PressableCard
            accessibilityRole="button"
            accessibilityLabel="Explore Utipal features"
            onPress={() => router.push('/explore')}
            style={[styles.topIcon, { backgroundColor: theme.surfacePill, borderColor: theme.borderSubtle }]}>
            <View style={styles.topIconInner}>
              <Ionicons name="compass-outline" size={20} color={theme.textPrimary} />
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
            scrollEventThrottle={16}
            onScroll={(event) => {
              const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
              nearBottomRef.current =
                contentSize.height - (contentOffset.y + layoutMeasurement.height) <=
                SCROLL_CONFIG.autoScrollBottomThreshold;
            }}
            onContentSizeChange={() => {
              if ((isConversationActive || loading) && nearBottomRef.current) {
                scrollRef.current?.scrollToEnd({ animated: true });
              }
            }}
            showsVerticalScrollIndicator={false}>
            {showHero ? (
              <Animated.View
                entering={FadeIn.duration(240)}
                exiting={FadeOut.duration(180)}
                style={styles.hero}>
                <View style={styles.mascotStage}>
                  <UtipalLogoMark
                    animated
                    state="idle"
                    size={isCompact ? 88 : 94}
                    accessibilityLabel="Utipal, your all-in-one AI assistant"
                  />
                </View>
                <View style={styles.greeting}>
                  <Text
                    style={[
                      styles.headline,
                      { color: theme.textPrimary, fontSize: isCompact ? 30 : 34 },
                    ]}>
                    Hi! I&apos;m <Text style={{ color: theme.accentPrimary }}>Utipal</Text>
                  </Text>
                  <View style={[styles.headlineAccent, { backgroundColor: theme.accentPrimary }]} />
                </View>
                <View style={[styles.actionsRow, { columnGap: actionGap }]}>
                  {quickActions.map((action) => {
                    const tool = action.tool
                      ? cueTools.find((item) => item.id === action.tool)
                      : undefined;
                    return (
                      <Pressable
                        key={action.label}
                        accessibilityRole="button"
                        accessibilityLabel={action.label}
                        disabled={loading || capturing}
                        onPress={() => {
                          if (action.tool) void runTool(action.tool);
                          else setDrawerVisible(true);
                        }}
                        style={({ pressed }) => [
                          styles.actionItem,
                          { width: actionWidth, opacity: pressed ? 0.62 : 1 },
                        ]}>
                        <View style={styles.actionInner}>
                          <Ionicons
                            name={tool?.icon ?? 'grid-outline'}
                            size={23}
                            color={tool ? tokens.ai.toolTints[tool.tint] : theme.textSecondary}
                          />
                          <Text
                            numberOfLines={2}
                            style={[styles.actionLabel, { color: theme.textSecondary }]}>
                            {action.label}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </Animated.View>
            ) : (
              <View style={styles.messages}>
                {messages.map((message) => (
                  <ChatMessageRow
                    key={message.id}
                    message={message}
                    disabled={loading || capturing}
                    onCopy={copyAnswer}
                    onPreviewImage={(uri, base64, source) =>
                      setPreviewImage({ uri, base64, source })
                    }
                    onResendEdit={message.role === 'user' ? resendEditedMessage : undefined}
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
              onPreviewImage={() => {
                if (selectedImage) {
                  setPreviewImage({
                    ...selectedImage,
                    source: selectedImage.source ?? 'upload',
                  });
                }
              }}
              maxInputHeight={SCROLL_CONFIG.composerMaxHeight}
              inputScrollThresholdPx={SCROLL_CONFIG.composerMaxHeight}
              loading={loading || capturing}
              onStop={stopCurrentRequest}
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
              onSelectTool={(tool) => void runTool(tool)}
              onSelectQuickCommand={(tool, extraPrompt) =>
                void runTool(tool, extraPrompt)
              }
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
      <PlusAttachmentSheet
        visible={attachmentSheetVisible}
        selectedImageUri={selectedImage?.uri}
        onPreviewSelectedImage={() => {
          if (selectedImage) {
            setPreviewImage({
              ...selectedImage,
              source: selectedImage.source ?? 'upload',
            });
          }
        }}
        onClose={() => setAttachmentSheetVisible(false)}
        onSelectImage={(image) => {
          setSelectedImage(image);
          setNotice('Image attached. Ask a question or send it for a description.');
          setAttachmentSheetVisible(false);
        }}
        onAction={selectAttachmentAction}
      />
      <CueSideDrawer
        visible={drawerVisible}
        busy={loading || capturing}
        currentConversationId={conversationId}
        onClose={() => setDrawerVisible(false)}
        onNewChat={startNewChat}
        onSelectConversation={openConversation}
        onSelectTool={(tool) => void runTool(tool)}
      />
      <MediaPreviewModal
        visible={Boolean(previewImage)}
        imageUri={previewImage?.uri}
        imageBase64={previewImage?.base64}
        imageWidth={previewImage?.width}
        imageHeight={previewImage?.height}
        source={previewImage?.source}
        onClose={() => setPreviewImage(undefined)}
        onUseWithTool={(tool, imageBase64) => {
          if (!previewImage) return;
          const image: CueImageAttachment = {
            uri: previewImage.uri,
            base64: imageBase64,
            width: previewImage.width ?? Math.min(width, 430),
            height: previewImage.height ?? Math.max(1, Math.round(width * 1.8)),
            source: previewImage.source,
          };
          setPreviewImage(undefined);
          void runTool(tool, undefined, image);
        }}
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
  topBarLeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.md,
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
  mascotStage: {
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
    minHeight: 55,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionInner: {
    alignItems: 'center',
    gap: 7,
    paddingVertical: 5,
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
