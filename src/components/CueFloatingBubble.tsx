import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import {
  GestureDetector,
  usePanGesture,
} from 'react-native-gesture-handler';
import { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { ServiceStatusBanner } from '@/components/ServiceStatusBanner';
import { UtipalLogoMark } from '@/components/UtipalLogoMark';
import { sendCueRequest } from '@/services/aiService';
import { getCueErrorMessage } from '@/services/serviceErrors';
import { useCueTheme } from '@/theme/ThemeProvider';
import { MOTION } from '@/theme/motion';
import { tokens } from '@/theme/tokens';
import { typography } from '@/theme/typography';

type CueFloatingBubbleProps = {
  enabled?: boolean;
  demo?: boolean;
  demoWidth?: number;
};

const MASCOT_SIZE = 82;
const DOCK_INSET = 10;
const suggestions = ['Help me reply', 'Summarize this', 'Explain this scene'];

export function CueFloatingBubble({
  enabled = true,
  demo = false,
  demoWidth,
}: CueFloatingBubbleProps) {
  const { theme } = useCueTheme();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [notice, setNotice] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [animationReady, setAnimationReady] = useState(false);

  const viewportWidth = demo ? demoWidth ?? windowWidth : windowWidth;
  const viewportHeight = demo ? 228 : windowHeight;
  const positionX = useSharedValue(
    Math.max(DOCK_INSET, viewportWidth - MASCOT_SIZE - DOCK_INSET),
  );
  const positionY = useSharedValue(
    Math.max(DOCK_INSET, Math.min(viewportHeight * 0.53, viewportHeight - MASCOT_SIZE - DOCK_INSET)),
  );
  const panelWidth = useSharedValue(MASCOT_SIZE);
  const panelHeight = useSharedValue(MASCOT_SIZE);
  const dragStartX = useSharedValue(0);
  const dragStartY = useSharedValue(0);
  const isDragging = useSharedValue(0);
  const dragOpacity = useSharedValue(1);

  const cardWidth = Math.max(MASCOT_SIZE, Math.min(328, viewportWidth - DOCK_INSET * 2));
  const cardHeight = demo ? 194 : 316;

  useEffect(() => {
    const frame = requestAnimationFrame(() => setAnimationReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const togglePanel = () => {
    const nextExpanded = !expanded;
    setExpanded(nextExpanded);
    panelWidth.value = withSpring(nextExpanded ? cardWidth : MASCOT_SIZE, MOTION.dragSpring);
    panelHeight.value = withSpring(nextExpanded ? cardHeight : MASCOT_SIZE, MOTION.dragSpring);

    const dockLeft = positionX.value + panelWidth.value / 2 < viewportWidth / 2;
    positionX.value = withSpring(
      dockLeft
        ? DOCK_INSET
        : viewportWidth -
            (nextExpanded ? cardWidth : MASCOT_SIZE) -
            DOCK_INSET,
      MOTION.dragSpring,
    );
    if (nextExpanded) {
      positionY.value = withSpring(
        Math.max(
          DOCK_INSET,
          Math.min(positionY.value, viewportHeight - cardHeight - DOCK_INSET),
        ),
        MOTION.dragSpring,
      );
    }
  };

  const panGesture = usePanGesture({
    minDistance: 8,
    runOnJS: false,
    onActivate: () => {
      'worklet';
      isDragging.value = 1;
      dragOpacity.value = withSpring(0.94, MOTION.dragSpring);
      dragStartX.value = positionX.value;
      dragStartY.value = positionY.value;
    },
    onUpdate: (event) => {
      'worklet';
      positionX.value = Math.max(
        DOCK_INSET,
        Math.min(
          viewportWidth - panelWidth.value - DOCK_INSET,
          dragStartX.value + event.translationX,
        ),
      );
      positionY.value = Math.max(
        DOCK_INSET,
        Math.min(
          viewportHeight - panelHeight.value - DOCK_INSET,
          dragStartY.value + event.translationY,
        ),
      );
    },
    onDeactivate: () => {
      'worklet';
      if (!isDragging.value) return;
      isDragging.value = 0;
      dragOpacity.value = withSpring(1, MOTION.dragSpring);
      const dockLeft = positionX.value + panelWidth.value / 2 < viewportWidth / 2;
      positionX.value = withSpring(
        dockLeft ? DOCK_INSET : viewportWidth - panelWidth.value - DOCK_INSET,
        MOTION.dragSpring,
      );
      positionY.value = withSpring(
        Math.max(
          DOCK_INSET,
          Math.min(
            positionY.value,
            viewportHeight - panelHeight.value - DOCK_INSET,
          ),
        ),
        MOTION.dragSpring,
      );
    },
  });

  const positionStyle = useAnimatedStyle(() => {
    if (!animationReady) {
      return {
        width: MASCOT_SIZE,
        height: MASCOT_SIZE,
        transform: [
          { translateX: Math.max(DOCK_INSET, viewportWidth - MASCOT_SIZE - DOCK_INSET) },
          {
            translateY: Math.max(
              DOCK_INSET,
              Math.min(viewportHeight * 0.53, viewportHeight - MASCOT_SIZE - DOCK_INSET),
            ),
          },
        ],
        opacity: 1,
      };
    }
    return {
      width: panelWidth.value,
      height: panelHeight.value,
      transform: [
        {
          translateX: Math.min(
            positionX.value,
            Math.max(DOCK_INSET, viewportWidth - panelWidth.value - DOCK_INSET),
          ),
        },
        {
          translateY: Math.min(
            positionY.value,
            Math.max(DOCK_INSET, viewportHeight - panelHeight.value - DOCK_INSET),
          ),
        },
      ],
      opacity: dragOpacity.value,
    };
  });

  if (!enabled && !demo) return null;

  const submitPrompt = async (value = prompt.trim()) => {
    if (loading) return;
    if (!value) {
      setNotice('Add a question and Utipal will be ready to help.');
      return;
    }
    setNotice('');
    setAnswer('');
    setLoading(true);
    try {
      const result = await sendCueRequest({ mode: 'assistant', userPrompt: value });
      if (result.response.mode !== 'assistant') {
        throw new Error('Utipal returned an unexpected response type.');
      }
      setAnswer(result.response.answer);
      setPrompt(value);
      if (result.persistenceWarning) setNotice(result.persistenceWarning);
    } catch (error: unknown) {
      setNotice(getCueErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View
      pointerEvents={demo ? 'auto' : 'box-none'}
      style={demo ? styles.demoStage : styles.overlay}>
      <Animated.View
        pointerEvents="auto"
        style={[
          styles.positionedPanel,
          {
            backgroundColor: expanded ? theme.surface : 'transparent',
            borderColor: expanded ? theme.borderSubtle : 'transparent',
            borderRadius: expanded ? 26 : MASCOT_SIZE / 2,
            overflow: expanded ? 'hidden' : 'visible',
          },
          positionStyle,
        ]}>
        {expanded ? (
          <View style={[styles.expandedContent, demo && styles.expandedDemo]}>
            <LinearGradient
              colors={[theme.surfaceElevated, theme.surface]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.glassSurface}
            />
            <View style={styles.panelHeader}>
              <GestureDetector gesture={panGesture}>
                <View style={styles.panelDragHandle}>
                  <UtipalLogoMark
                    animated
                    state="listening"
                    size={42}
                    onPress={togglePanel}
                    accessibilityLabel="Collapse the Utipal assistant"
                  />
                  <View>
                    <Text style={[styles.panelEyebrow, { color: theme.accentPrimary }]}>
                      YOUR SIDEKICK
                    </Text>
                    <Text style={[styles.panelTitle, { color: theme.textPrimary }]}>
                      Ask Cue
                    </Text>
                  </View>
                </View>
              </GestureDetector>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close Utipal assistant"
                onPress={togglePanel}
                style={[styles.closeButton, { backgroundColor: theme.background }]}>
                <Text style={[styles.closeGlyph, { color: theme.textSecondary }]}>×</Text>
              </Pressable>
            </View>

            <Text
              style={[
                styles.panelDescription,
                demo && styles.demoDescription,
                { color: theme.textSecondary },
              ]}>
              What are you looking at?
            </Text>
            <View
              style={[
                styles.composer,
                demo && styles.demoComposer,
                { backgroundColor: theme.background },
              ]}>
              <TextInput
                accessibilityLabel="Ask Utipal anything"
                value={prompt}
                onChangeText={(value) => {
                  setPrompt(value);
                  setNotice('');
                  setAnswer('');
                }}
                onSubmitEditing={() => void submitPrompt()}
                placeholder="Ask about this screen..."
                placeholderTextColor={theme.textPlaceholder}
                returnKeyType="send"
                style={[
                  styles.promptInput,
                  demo && styles.demoPromptInput,
                  { color: theme.textPrimary },
                ]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send prompt"
                disabled={loading}
                onPress={() => void submitPrompt()}
                style={styles.sendButton}>
                <LinearGradient
                  colors={[theme.accentPrimary, theme.accentSecondary]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.sendGradient, demo && styles.demoSendGradient]}>
                  {loading ? (
                    <UtipalLogoMark animated state="thinking" size={24} />
                  ) : (
                    <Text style={[styles.sendGlyph, { color: theme.background }]}>{'>'}</Text>
                  )}
                </LinearGradient>
              </Pressable>
            </View>

            {answer ? (
              <View style={[styles.answerCard, { backgroundColor: theme.background }]}>
                <Text selectable style={[styles.answerText, { color: theme.textPrimary }]}>
                  {answer}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Copy Utipal answer"
                  onPress={() => {
                      void Clipboard.setStringAsync(answer).then((copied) => {
                        if (copied) {
                          setNotice('Copied to clipboard.');
                        } else {
                          setNotice('Clipboard access is unavailable.');
                        }
                      }).catch((error: unknown) => setNotice(getCueErrorMessage(error)));
                  }}
                  style={styles.copyAnswer}>
                  <Ionicons name="copy-outline" size={14} color={theme.accentPrimary} />
                  <Text style={[styles.suggestionText, { color: theme.accentPrimary }]}>Copy</Text>
                </Pressable>
              </View>
            ) : null}
            {notice ? <ServiceStatusBanner message={notice} /> : (
              <View style={styles.suggestions}>
                {suggestions.slice(0, demo ? 2 : suggestions.length).map((item) => (
                  <Pressable
                    key={item}
                    onPress={() => setPrompt(item)}
                    style={[styles.suggestion, { borderColor: theme.borderSubtle }]}>
                    <Text style={[styles.suggestionText, { color: theme.textSecondary }]}>
                      {item}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
            {!demo && <View style={styles.panelFooter}>
              <View style={[styles.liveDot, { backgroundColor: theme.success }]} />
              <Text style={[styles.footerLabel, { color: theme.textSecondary }]}>
                SCREEN CONTEXT STAYS IN YOUR CONTROL
              </Text>
            </View>}
          </View>
        ) : (
          <GestureDetector gesture={panGesture}>
            <View style={styles.mascotHandle}>
              <UtipalLogoMark
                animated
                state={loading ? 'thinking' : answer ? 'done' : 'idle'}
                size={MASCOT_SIZE}
                onPress={togglePanel}
                accessibilityLabel="Wake Utipal assistant"
              />
            </View>
          </GestureDetector>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 100,
  },
  demoStage: {
    width: '100%',
    height: 228,
    position: 'relative',
    overflow: 'hidden',
  },
  positionedPanel: {
    position: 'absolute',
    left: 0,
    top: 0,
    overflow: 'hidden',
    borderWidth: 1,
    shadowColor: tokens.colors.effects.shadow,
    shadowOpacity: 0.2,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 16,
  },
  mascotHandle: {
    alignItems: 'center',
    justifyContent: 'center',
    width: MASCOT_SIZE,
    height: MASCOT_SIZE,
  },
  expandedContent: {
    flex: 1,
    padding: 16,
    gap: 12,
    overflow: 'hidden',
  },
  expandedDemo: {
    padding: 10,
    gap: 5,
  },
  glassSurface: {
    ...StyleSheet.absoluteFill,
    borderRadius: 26,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  panelDragHandle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  panelEyebrow: {
    fontFamily: typography.mono,
    fontSize: 8,
    letterSpacing: 0.8,
  },
  panelTitle: {
    fontFamily: typography.displayMedium,
    fontSize: 18,
    marginTop: 2,
  },
  closeButton: {
    width: 31,
    height: 31,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeGlyph: {
    fontSize: 23,
    lineHeight: 26,
  },
  panelDescription: {
    fontFamily: typography.body,
    fontSize: 12,
  },
  demoDescription: {
    fontSize: 10,
  },
  composer: {
    minHeight: 48,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 5,
    paddingLeft: 12,
    gap: 8,
  },
  demoComposer: {
    minHeight: 40,
    padding: 3,
    paddingLeft: 9,
    gap: 5,
  },
  demoPromptInput: {
    minHeight: 32,
    fontSize: 9,
  },
  promptInput: {
    flex: 1,
    minHeight: 38,
    fontFamily: typography.body,
    fontSize: 11,
  },
  sendButton: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  sendGradient: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoSendGradient: {
    width: 32,
    height: 32,
  },
  sendGlyph: {
    fontFamily: typography.bodyBold,
    fontSize: 17,
  },
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  suggestion: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  suggestionText: {
    fontFamily: typography.bodyMedium,
    fontSize: 8,
  },
  answerCard: { borderRadius: 13, padding: 11, gap: 7 },
  answerText: { fontFamily: typography.body, fontSize: 10, lineHeight: 15 },
  copyAnswer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 5 },
  panelFooter: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  footerLabel: {
    fontFamily: typography.mono,
    fontSize: 7,
    letterSpacing: 0.25,
  },
});
