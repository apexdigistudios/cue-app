import { Ionicons } from '@expo/vector-icons';
import { usePanGesture, GestureDetector } from 'react-native-gesture-handler';
import { useEffect, useRef, useState } from 'react';
import type { ComponentRef, RefObject } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  SlideInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { captureRef } from 'react-native-view-shot';

import { RichMessageContent } from '@/components/RichMessageContent';
import { getCueErrorMessage } from '@/services/serviceErrors';
import { sendCueRequest, type CueHistoryItem, type CueResponse } from '@/services/aiService';
import { cueTools, type CueToolId } from '@/tools';
import { useCueTheme } from '@/theme/ThemeProvider';
import { tokens } from '@/theme/tokens';
import { typography } from '@/theme/typography';

type UtiEdgeCoPilotProps = {
  captureTarget: RefObject<ComponentRef<typeof View> | null>;
  screenHeight: number;
  screenText: string;
};

type OverlayStage = 'resting' | 'open' | 'hidden' | 'sheet';

const radialToolIds: CueToolId[] = [
  'summarize',
  'explain',
  'translate',
  'reply-helper',
  'fact-check',
];
const radialNodePositions = [
  { right: 59, top: 10 },
  { right: 76, top: 37 },
  { right: 82, top: 66 },
  { right: 76, top: 95 },
  { right: 59, top: 122 },
];
const replySuggestions = ['Make it more playful', 'Keep it casual', 'Give me a bolder option'];

function formatResponse(response: CueResponse) {
  if (response.mode === 'summarize') {
    return `## TL;DR\n${response.tldr}\n\n## Key takeaways\n${response.bullets
      .map((item) => `- ${item}`)
      .join('\n')}`;
  }
  if (response.mode === 'chat_rizz') {
    return `${response.replies
      .map((reply, index) => `${index + 1}. ${reply}`)
      .join('\n')}\n\n**Utipal’s tip:** ${response.tip}`;
  }
  return response.answer;
}

export function UtiEdgeCoPilot({
  captureTarget,
  screenHeight,
  screenText,
}: UtiEdgeCoPilotProps) {
  const { theme } = useCueTheme();
  const [stage, setStage] = useState<OverlayStage>('resting');
  const [activeToolId, setActiveToolId] = useState<CueToolId | null>(null);
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [response, setResponse] = useState('');
  const [responseRevision, setResponseRevision] = useState(0);
  const [revealedBlocks, setRevealedBlocks] = useState(0);
  const [history, setHistory] = useState<CueHistoryItem[]>([]);
  const [conversationId, setConversationId] = useState<string>();
  const [followUp, setFollowUp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [handleHighlighted, setHandleHighlighted] = useState(false);
  const requestId = useRef(0);
  const positionY = useSharedValue(Math.max(56, (screenHeight - 54) / 2));
  const dragStartY = useSharedValue(0);

  const drag = usePanGesture({
    minDistance: 5,
    runOnJS: false,
    onActivate: () => {
      'worklet';
      dragStartY.value = positionY.value;
    },
    onUpdate: (event) => {
      'worklet';
      positionY.value = Math.max(
        56,
        Math.min(screenHeight - 110, dragStartY.value + event.translationY),
      );
    },
    onDeactivate: () => {
      'worklet';
      positionY.value = withSpring(
        Math.max(56, Math.min(screenHeight - 110, positionY.value)),
        { damping: 20, stiffness: 260 },
      );
    },
  });

  const handlePositionStyle = useAnimatedStyle(() => ({
    opacity: withTiming(handleHighlighted ? 1 : 0.45, {
      duration: handleHighlighted ? 120 : 180,
    }),
    transform: [{ translateY: positionY.value }],
  }), [handleHighlighted]);
  const arcPositionStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: positionY.value - 61 }],
  }));
  const responseBlocks = response.split(/\n{2,}/).filter(Boolean);

  useEffect(() => {
    const blockCount = response.split(/\n{2,}/).filter(Boolean).length;
    if (!blockCount) return;

    let visibleBlocks = 0;
    const timer = setInterval(() => {
      visibleBlocks += 1;
      setRevealedBlocks(visibleBlocks);
      if (visibleBlocks >= blockCount) clearInterval(timer);
    }, 140);
    return () => clearInterval(timer);
  }, [response, responseRevision]);
  const closeSheet = () => {
    requestId.current += 1;
    setBusy(false);
    setStage('resting');
    setError('');
    setFollowUp('');
  };

  const runTool = async (toolId: CueToolId) => {
    if (busy) return;
    const tool = cueTools.find((item) => item.id === toolId);
    if (!tool) return;

    const activeRequestId = ++requestId.current;
    setActiveToolId(toolId);
    setStage('hidden');
    setScreenshot(null);
    setResponse('');
    setRevealedBlocks(0);
    setHistory([]);
    setConversationId(undefined);
    setFollowUp('');
    setError('');
    setBusy(true);

    try {
      await new Promise((resolve) => setTimeout(resolve, 80));
      const target = captureTarget.current;
      if (!target) throw new Error('The iPhone preview is not ready to capture yet.');
      const image = await captureRef(target, {
        format: 'jpg',
        quality: 0.72,
        result: 'data-uri',
      });
      if (!image.startsWith('data:image/')) {
        throw new Error('Utipal could not capture the simulated iPhone screen.');
      }
      if (requestId.current !== activeRequestId) return;

      setScreenshot(image);
      setStage('sheet');
      const result = await sendCueRequest({
        mode: tool.mode,
        userPrompt: tool.prompt,
        screenText,
        imageBase64: image,
      });
      if (requestId.current !== activeRequestId) return;

      const content = formatResponse(result.response);
      setRevealedBlocks(0);
      setResponseRevision((revision) => revision + 1);
      setResponse(content);
      setConversationId(result.conversationId);
      setHistory([
        { role: 'user', content: tool.prompt, hasImage: true, imageBase64: image },
        { role: 'assistant', content },
      ]);
    } catch (cause: unknown) {
      if (requestId.current === activeRequestId) {
        setError(getCueErrorMessage(cause));
        setStage('sheet');
      }
    } finally {
      if (requestId.current === activeRequestId) setBusy(false);
    }
  };

  const submitFollowUp = async (text = followUp) => {
    const prompt = text.trim();
    if (!prompt || busy || !screenshot) return;

    const activeRequestId = ++requestId.current;
    setBusy(true);
    setError('');
    setFollowUp('');
    try {
      const result = await sendCueRequest({
        mode: 'assistant',
        userPrompt: prompt,
        screenText,
        imageBase64: screenshot,
        conversationId,
        history,
      });
      if (requestId.current !== activeRequestId) return;

      const content = formatResponse(result.response);
      setRevealedBlocks(0);
      setResponseRevision((revision) => revision + 1);
      setResponse(content);
      setConversationId(result.conversationId);
      setHistory((current) => [
        ...current,
        { role: 'user', content: prompt },
        { role: 'assistant', content },
      ]);
    } catch (cause: unknown) {
      if (requestId.current === activeRequestId) setError(getCueErrorMessage(cause));
    } finally {
      if (requestId.current === activeRequestId) setBusy(false);
    }
  };

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {stage === 'resting' ? (
        <GestureDetector gesture={drag}>
          <Animated.View style={[styles.handleHitArea, handlePositionStyle]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open Utipal co-pilot"
              onPress={() => setStage('open')}
              onPressIn={() => setHandleHighlighted(true)}
              onPressOut={() => setHandleHighlighted(false)}
              onHoverIn={() => setHandleHighlighted(true)}
              onHoverOut={() => setHandleHighlighted(false)}
              style={styles.handleTouchTarget}>
              <View
                style={[
                  styles.edgePill,
                  {
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.borderSubtle,
                    shadowColor: theme.accentPrimary,
                  },
                ]}
              />
            </Pressable>
          </Animated.View>
        </GestureDetector>
      ) : null}

      {stage === 'open' ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss Utipal tools"
            onPress={() => setStage('resting')}
            style={StyleSheet.absoluteFill}
          />
          <Animated.View style={[styles.arcWrapper, arcPositionStyle]}>
            <View
              style={[
                styles.edgeHub,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.borderSubtle,
                  shadowColor: theme.accentPrimary,
                },
              ]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close Utipal tools"
                onPress={() => setStage('resting')}
                style={styles.hubClose}>
                <Text style={[styles.closeGlyph, { color: theme.textPrimary }]}>×</Text>
              </Pressable>
            </View>
            {radialToolIds.map((toolId, index) => {
              const tool = cueTools.find((item) => item.id === toolId);
              if (!tool) return null;
              return (
                <Animated.View
                  key={tool.id}
                  entering={FadeInDown.delay(index * 28).springify()}
                  exiting={FadeOut.duration(100)}
                  style={[styles.toolNode, radialNodePositions[index]]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Run ${tool.title}`}
                    onPress={() => void runTool(tool.id)}
                    style={[
                      styles.toolNodeButton,
                      { backgroundColor: theme.surfaceElevated, borderColor: theme.borderSubtle },
                    ]}>
                    <Text style={styles.toolEmoji}>{tool.emoji}</Text>
                  </Pressable>
                </Animated.View>
              );
            })}
          </Animated.View>
        </>
      ) : null}

      {stage === 'sheet' ? (
        <>
          <Animated.View entering={FadeIn.duration(150)} style={styles.sheetBackdrop}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close Utipal response"
              onPress={closeSheet}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <Animated.View
            entering={SlideInDown.duration(260)}
            style={[
              styles.resultSheet,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.borderSubtle },
            ]}>
            <View style={styles.sheetHandleWrap}>
              <View style={[styles.sheetHandle, { backgroundColor: theme.textSecondary }]} />
            </View>
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleGroup}>
                {screenshot ? (
                  <Image source={{ uri: screenshot }} style={styles.screenshotThumb} />
                ) : null}
                <View style={styles.sheetTitleCopy}>
                  <Text style={[styles.sheetTitle, { color: theme.textPrimary }]}>Utipal</Text>
                  <Text numberOfLines={1} style={[styles.sheetSubtitle, { color: theme.textSecondary }]}>
                    {cueTools.find((tool) => tool.id === activeToolId)?.title ?? 'Screen co-pilot'}
                  </Text>
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close Utipal response"
                onPress={closeSheet}
                style={styles.sheetClose}>
                <Ionicons name="close" size={18} color={theme.textSecondary} />
              </Pressable>
            </View>

            {busy ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={theme.accentPrimary} />
                <Text style={[styles.statusText, { color: theme.textSecondary }]}>
                  Utipal is reading your screen…
                </Text>
              </View>
            ) : null}
            {!busy && response && revealedBlocks < responseBlocks.length ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={theme.accentPrimary} />
                <Text style={[styles.statusText, { color: theme.textSecondary }]}>
                  Utipal is composing…
                </Text>
              </View>
            ) : null}
            {error ? (
              <Text accessibilityRole="alert" style={[styles.errorText, { color: theme.warning }]}>
                {error}
              </Text>
            ) : null}
            <ScrollView
              style={styles.responseScroll}
              contentContainerStyle={styles.responseContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {revealedBlocks > 0 ? (
                <RichMessageContent
                  content={responseBlocks.slice(0, revealedBlocks).join('\n\n')}
                />
              ) : !busy && !error ? (
                <Text style={[styles.statusText, { color: theme.textSecondary }]}>
                  Your screen snapshot is ready.
                </Text>
              ) : null}
            </ScrollView>

            {activeToolId === 'reply-helper' && response ? (
              <ScrollView
                horizontal
                contentContainerStyle={styles.suggestions}
                showsHorizontalScrollIndicator={false}>
                {replySuggestions.map((suggestion) => (
                  <Pressable
                    key={suggestion}
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() => void submitFollowUp(suggestion)}
                    style={[
                      styles.suggestion,
                      { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
                    ]}>
                    <Text style={[styles.suggestionText, { color: theme.textSecondary }]}>
                      {suggestion}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}

            <View style={[styles.followUpBar, { backgroundColor: theme.surface, borderColor: theme.borderSubtle }]}>
              <TextInput
                accessibilityLabel="Ask Utipal a follow-up question"
                editable={!busy}
                onChangeText={setFollowUp}
                onSubmitEditing={() => void submitFollowUp()}
                placeholder="Ask Utipal a follow-up..."
                placeholderTextColor={theme.textPlaceholder}
                returnKeyType="send"
                value={followUp}
                style={[styles.followUpInput, { color: theme.textPrimary }]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send follow-up to Utipal"
                disabled={busy || !followUp.trim()}
                onPress={() => void submitFollowUp()}
                style={[
                  styles.followUpSend,
                  { backgroundColor: theme.contrastButtonBg },
                  busy || !followUp.trim() ? styles.disabled : null,
                ]}>
                <Ionicons name="arrow-up" size={17} color={theme.contrastButtonIcon} />
              </Pressable>
            </View>
          </Animated.View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  handleHitArea: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 32,
    height: 54,
    alignItems: 'flex-end',
    zIndex: 10,
  },
  handleTouchTarget: {
    width: 32,
    height: 54,
    alignItems: 'flex-end',
  },
  edgePill: {
    width: 8,
    height: 54,
    borderTopLeftRadius: tokens.radius.pill,
    borderBottomLeftRadius: tokens.radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderRightWidth: 0,
    shadowOpacity: 0.45,
    shadowRadius: 9,
    shadowOffset: { width: -2, height: 0 },
    elevation: 5,
  },
  arcWrapper: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 148,
    height: 176,
    zIndex: 11,
  },
  edgeHub: {
    position: 'absolute',
    right: 0,
    top: 44,
    width: 48,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: 44,
    borderBottomLeftRadius: 44,
    borderWidth: StyleSheet.hairlineWidth,
    borderRightWidth: 0,
    shadowOpacity: 0.36,
    shadowRadius: 12,
    shadowOffset: { width: -2, height: 0 },
    elevation: 6,
  },
  hubClose: {
    width: 40,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeGlyph: { fontFamily: typography.body, fontSize: 28, lineHeight: 34 },
  toolNode: { position: 'absolute', width: 44, height: 44 },
  toolNodeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: tokens.radius.pill,
    shadowColor: tokens.colors.effects.shadow,
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  toolEmoji: { fontSize: 19 },
  sheetBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: tokens.colors.effects.backdrop,
    zIndex: 20,
  },
  resultSheet: {
    position: 'absolute',
    left: 6,
    right: 6,
    bottom: 6,
    height: '66%',
    minHeight: 220,
    maxHeight: '90%',
    zIndex: 21,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: tokens.radius.sheet,
    borderCurve: 'continuous',
    paddingHorizontal: tokens.spacing.md,
    paddingBottom: tokens.spacing.sm,
    overflow: 'hidden',
  },
  sheetHandleWrap: { height: 18, alignItems: 'center', justifyContent: 'center' },
  sheetHandle: { width: 34, height: 4, borderRadius: tokens.radius.pill, opacity: 0.46 },
  sheetHeader: {
    minHeight: 53,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.xs,
  },
  sheetTitleGroup: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm },
  screenshotThumb: {
    width: 38,
    height: 46,
    borderRadius: tokens.radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.colors.effects.glassBorderDark,
  },
  sheetTitleCopy: { flex: 1 },
  sheetTitle: { fontFamily: typography.displayMedium, fontSize: 14 },
  sheetSubtitle: { fontFamily: typography.body, fontSize: 10, marginTop: 2 },
  sheetClose: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radius.pill,
  },
  loadingRow: {
    minHeight: 27,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
  },
  statusText: { fontFamily: typography.body, fontSize: 11, lineHeight: 16 },
  errorText: { fontFamily: typography.body, fontSize: 11, lineHeight: 16, marginBottom: 4 },
  responseScroll: { flex: 1 },
  responseContent: { paddingBottom: tokens.spacing.xs },
  suggestions: { gap: tokens.spacing.xs, paddingVertical: tokens.spacing.xs },
  suggestion: {
    minHeight: 30,
    justifyContent: 'center',
    borderRadius: tokens.radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: tokens.spacing.sm,
  },
  suggestionText: { fontFamily: typography.body, fontSize: 10 },
  followUpBar: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: tokens.radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: tokens.spacing.md,
    paddingRight: 4,
    marginTop: tokens.spacing.xs,
  },
  followUpInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 8,
    fontFamily: typography.body,
    fontSize: 12,
  },
  followUpSend: {
    width: 32,
    height: 32,
    borderRadius: tokens.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.45 },
});
