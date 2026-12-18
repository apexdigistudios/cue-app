import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { usePanGesture, GestureDetector } from 'react-native-gesture-handler';
import { useEffect, useRef, useState } from 'react';
import type { ComponentProps, ComponentRef, RefObject } from 'react';
import {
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
  useReducedMotion,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { captureRef } from 'react-native-view-shot';

import { RichMessageContent } from '@/components/RichMessageContent';
import { MediaPreviewModal } from '@/components/MediaPreviewModal';
import { UtipalLogoMark } from '@/components/UtipalLogoMark';
import { getCueErrorMessage } from '@/services/serviceErrors';
import { sendCueRequest, type CueHistoryItem, type CueResponse } from '@/services/aiService';
import type { ChatHandoff } from '@/state/ChatHandoffContext';
import { cueTools, type CueToolId } from '@/tools';
import { useCueTheme } from '@/theme/ThemeProvider';
import { MOTION } from '@/theme/motion';
import { tokens } from '@/theme/tokens';
import { typography } from '@/theme/typography';

type UtiEdgeCoPilotProps = {
  captureTarget: RefObject<ComponentRef<typeof View> | null>;
  screenHeight: number;
  screenText: string;
  onExpand: (handoff: ChatHandoff) => void;
};

type OverlayStage = 'resting' | 'open' | 'hidden' | 'sheet';

const radialToolIds = [
  'summarize',
  'explain',
  'translate',
  'reply-helper',
  'fact-check',
] as const satisfies readonly CueToolId[];
const radialToolIcons: Record<
  (typeof radialToolIds)[number],
  ComponentProps<typeof Ionicons>['name']
> = {
  summarize: 'document-text',
  explain: 'bulb',
  translate: 'language',
  'reply-helper': 'chatbubble-ellipses',
  'fact-check': 'shield-checkmark',
};
const radialToolColorKeys: Record<
  (typeof radialToolIds)[number],
  keyof typeof tokens.ai.radialToolTints.dark
> = {
  summarize: 'summarize',
  explain: 'explain',
  translate: 'translate',
  'reply-helper': 'reply',
  'fact-check': 'factCheck',
};
const ARC_WIDTH = 253;
const ARC_HEIGHT = 232;
const ARC_CENTER_X = ARC_WIDTH - 24;
const ARC_CENTER_Y = ARC_HEIGHT / 2;
const NODE_SIZE = 46;
const RADIAL_RADIUS = 92;
const RADIAL_ANGLES = [-58, -29, 0, 29, 58];
const radialNodeGeometry = RADIAL_ANGLES.map((angle) => {
  const radians = (angle * Math.PI) / 180;
  const centerX = ARC_CENTER_X - RADIAL_RADIUS * Math.cos(radians);
  const centerY = ARC_CENTER_Y + RADIAL_RADIUS * Math.sin(radians);
  const left = centerX - NODE_SIZE / 2;
  const top = centerY - NODE_SIZE / 2;
  return {
    left,
    top,
  };
});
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
  onExpand,
}: UtiEdgeCoPilotProps) {
  const { theme } = useCueTheme();
  const reduceMotion = useReducedMotion();
  const [stage, setStage] = useState<OverlayStage>('resting');
  const [activeToolId, setActiveToolId] = useState<CueToolId | null>(null);
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [previewVisible, setPreviewVisible] = useState(false);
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
  const minimumHandleY = Math.min(ARC_HEIGHT - ARC_CENTER_Y - 27, (screenHeight - 54) / 2);
  const maximumHandleY = Math.max(minimumHandleY, screenHeight - (ARC_HEIGHT - ARC_CENTER_Y + 27));
  const initialHandleY = Math.max(
    minimumHandleY,
    Math.min(maximumHandleY, (screenHeight - 54) / 2),
  );
  const positionY = useSharedValue(initialHandleY);
  const dragStartY = useSharedValue(0);
  const isLightTheme = theme.mode === 'light';
  const glassFill = isLightTheme
    ? tokens.colors.effects.liquidGlassLightFill
    : tokens.colors.effects.liquidGlassDarkFill;
  const glassSpecular = isLightTheme
    ? tokens.colors.effects.liquidGlassLightSpecular
    : tokens.colors.effects.liquidGlassDarkSpecular;
  const glassRim = isLightTheme
    ? tokens.colors.effects.liquidGlassLightRim
    : tokens.colors.effects.liquidGlassDarkRim;
  const glassHairline = isLightTheme
    ? tokens.colors.effects.liquidGlassLightHairline
    : tokens.colors.effects.liquidGlassDarkHairline;
  const specularGradient = [glassSpecular, tokens.colors.effects.transparentWhite] as const;
  const toolCircleFill = isLightTheme
    ? tokens.colors.effects.radialToolLightFill
    : tokens.colors.effects.radialToolDarkFill;
  const toolCircleBorder = isLightTheme
    ? tokens.colors.effects.radialToolLightBorder
    : tokens.colors.effects.radialToolDarkBorder;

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
        minimumHandleY,
        Math.min(maximumHandleY, dragStartY.value + event.translationY),
      );
    },
    onDeactivate: () => {
      'worklet';
      positionY.value = withSpring(
        Math.max(minimumHandleY, Math.min(maximumHandleY, positionY.value)),
        MOTION.standardSpring,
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
    transform: [{ translateY: positionY.value - (ARC_HEIGHT / 2 - 27) }],
  }));
  const responseBlocks = response.split(/\n{2,}/).filter(Boolean);
  const expandToFullApp = () => {
    if (busy) return;
    setStage('resting');
    onExpand({
      history,
      draft: followUp,
      screenUri: screenshot,
      conversationId,
      activeToolId,
    });
  };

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
                    backgroundColor: glassFill,
                    borderColor: glassHairline,
                    shadowColor: theme.accentPrimary,
                  },
                ]}>
                <LinearGradient
                  pointerEvents="none"
                  colors={specularGradient}
                  start={{ x: 0.4, y: 0 }}
                  end={{ x: 0.8, y: 1 }}
                  style={styles.edgePillHighlight}
                />
              </View>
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
                  backgroundColor: glassFill,
                  borderColor: glassHairline,
                  shadowColor: theme.accentPrimary,
                },
              ]}>
              <LinearGradient
                pointerEvents="none"
                colors={specularGradient}
                start={{ x: 0.35, y: 0 }}
                end={{ x: 0.8, y: 1 }}
                style={styles.hubHighlight}
              />
              <View
                pointerEvents="none"
                style={[styles.hubRim, { borderColor: glassRim }]}
              />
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
                  entering={reduceMotion ? undefined : FadeInDown.delay(index * 28).springify()}
                  exiting={reduceMotion ? undefined : FadeOut.duration(100)}
                  style={[
                    styles.toolNodeWrap,
                    {
                      left: radialNodeGeometry[index].left,
                      top: radialNodeGeometry[index].top,
                    },
                  ]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Run ${tool.title}`}
                    accessibilityHint={`Runs ${tool.title} on the current screen.`}
                    onPress={() => void runTool(tool.id)}
                    style={[
                      styles.toolNodeButton,
                      {
                        backgroundColor: toolCircleFill,
                        borderColor: toolCircleBorder,
                        shadowColor: tokens.colors.effects.shadow,
                      },
                    ]}>
                    <Ionicons
                      name={radialToolIcons[toolId]}
                      size={22}
                      color={tokens.ai.radialToolTints[theme.mode][radialToolColorKeys[toolId]]}
                    />
                  </Pressable>
                </Animated.View>
              );
            })}
          </Animated.View>
        </>
      ) : null}

      {stage === 'sheet' ? (
        <>
          <Animated.View
            entering={reduceMotion ? undefined : FadeIn.duration(150)}
            style={styles.sheetBackdrop}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close Utipal response"
              onPress={closeSheet}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <Animated.View
            entering={reduceMotion ? undefined : SlideInDown.duration(260)}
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
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Preview screen capture"
                    onPress={() => setPreviewVisible(true)}>
                    <Image source={{ uri: screenshot }} style={styles.screenshotThumb} />
                  </Pressable>
                ) : null}
                <View style={styles.sheetTitleCopy}>
                  <View style={styles.sheetBrand}>
                    <UtipalLogoMark size={17} color={theme.textPrimary} />
                    <Text style={[styles.sheetTitle, { color: theme.textPrimary }]}>Utipal</Text>
                  </View>
                  <Text numberOfLines={1} style={[styles.sheetSubtitle, { color: theme.textSecondary }]}>
                    {cueTools.find((tool) => tool.id === activeToolId)?.title ?? 'Screen co-pilot'}
                  </Text>
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Expand to Full App"
                disabled={busy}
                onPress={expandToFullApp}
                style={[
                  styles.expandButton,
                  { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
                  busy ? styles.disabled : null,
                ]}>
                <Ionicons name="expand-outline" size={15} color={theme.textPrimary} />
                <Text style={[styles.expandButtonText, { color: theme.textPrimary }]}>
                  Full App
                </Text>
              </Pressable>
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
                <UtipalLogoMark animated state="capturing" size={28} />
                <Text style={[styles.statusText, { color: theme.textSecondary }]}>
                  Utipal is reading your screen…
                </Text>
              </View>
            ) : null}
            {!busy && response && revealedBlocks < responseBlocks.length ? (
              <View style={styles.loadingRow}>
                <UtipalLogoMark animated state="thinking" size={28} />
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
              scrollEventThrottle={16}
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
                keyboardShouldPersistTaps="handled"
                scrollEventThrottle={16}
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
      <MediaPreviewModal
        visible={previewVisible}
        imageUri={screenshot ?? undefined}
        imageBase64={screenshot ?? undefined}
        source="screen-capture"
        onClose={() => setPreviewVisible(false)}
        onUseWithTool={(toolId) => {
          const tool = cueTools.find((item) => item.id === toolId);
          if (!tool || !screenshot) return;
          setPreviewVisible(false);
          setStage('resting');
          onExpand({
            history,
            draft: tool.prompt,
            screenUri: screenshot,
            conversationId,
            activeToolId: toolId,
          });
        }}
      />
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
    overflow: 'hidden',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: -2, height: 0 },
    elevation: 6,
  },
  edgePillHighlight: {
    ...StyleSheet.absoluteFill,
    borderTopLeftRadius: tokens.radius.pill,
    borderBottomLeftRadius: tokens.radius.pill,
  },
  arcWrapper: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: ARC_WIDTH,
    height: ARC_HEIGHT,
    zIndex: 11,
  },
  edgeHub: {
    position: 'absolute',
    right: tokens.spacing.zero,
    top: ARC_CENTER_Y - 44,
    width: 48,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: 44,
    borderBottomLeftRadius: 44,
    borderWidth: StyleSheet.hairlineWidth,
    borderRightWidth: 0,
    ...tokens.elevation.liquidGlass,
  },
  hubHighlight: {
    ...StyleSheet.absoluteFill,
    borderTopLeftRadius: 44,
    borderBottomLeftRadius: 44,
  },
  hubRim: {
    ...StyleSheet.absoluteFill,
    top: 4,
    bottom: 4,
    left: 4,
    right: 4,
    borderWidth: tokens.borders.luminousRim,
    borderRightWidth: 0,
    borderTopLeftRadius: 40,
    borderBottomLeftRadius: 40,
  },
  hubClose: {
    zIndex: 1,
    width: 40,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeGlyph: { fontFamily: typography.body, fontSize: 28, lineHeight: 34 },
  toolNodeWrap: {
    position: 'absolute',
    width: NODE_SIZE,
    height: NODE_SIZE,
    zIndex: 1,
  },
  toolNodeButton: {
    width: NODE_SIZE,
    height: NODE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: tokens.radius.pill,
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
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
  sheetBrand: { flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.xs },
  sheetSubtitle: { fontFamily: typography.body, fontSize: 10, marginTop: 2 },
  sheetClose: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radius.pill,
  },
  expandButton: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacing.xs,
    paddingHorizontal: tokens.spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: tokens.radius.pill,
  },
  expandButtonText: { fontFamily: typography.bodyMedium, fontSize: 10 },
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
