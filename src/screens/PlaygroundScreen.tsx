import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { captureRef } from 'react-native-view-shot';
import { usePanGesture, GestureDetector } from 'react-native-gesture-handler';
import { useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { CueOrb } from '@/components/CueOrb';
import { RichMessageContent } from '@/components/RichMessageContent';
import { getCueErrorMessage } from '@/services/serviceErrors';
import { sendCueRequest, type CueResponse } from '@/services/aiService';
import { cueTools, type CueToolId } from '@/tools';
import { useCueTheme } from '@/theme/ThemeProvider';
import { tokens } from '@/theme/tokens';
import { typography } from '@/theme/typography';

type DemoAppId =
  | 'messages'
  | 'gistme'
  | 'safari'
  | 'mail'
  | 'instagram'
  | 'notes'
  | 'maps'
  | 'settings';

type DemoApp = {
  id: DemoAppId;
  name: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  context: string;
  title: string;
  body: string;
};

const demoApps: DemoApp[] = [
  {
    id: 'messages',
    name: 'Messages',
    icon: 'chatbubble-ellipses',
    context: 'Group chat with Maya and Jordan. Maya writes: “We should do something spontaneous this weekend.” Jordan says: “I’m in, but someone else has to pick the plan this time 😅”.',
    title: 'Weekend plans',
    body: 'Maya: We should do something spontaneous this weekend.\n\nJordan: I’m in, but someone else has to pick the plan this time 😅\n\nMaya: Cue, you’re usually good at this. Any ideas?',
  },
  {
    id: 'gistme',
    name: 'GistMe',
    icon: 'people',
    context: 'Campus community post by Riley Chen: “The student garden is looking for volunteers this Saturday, 9am–noon. Tools and lunch provided. Sign up by Thursday so we can plan beds and supplies.”',
    title: 'Campus community',
    body: 'Riley Chen · 12 min ago\n\nThe student garden is looking for volunteers this Saturday, 9am–noon. Tools and lunch provided. Sign up by Thursday so we can plan beds and supplies.\n\n💚 28 likes   💬 6 comments',
  },
  {
    id: 'safari',
    name: 'Safari / News',
    icon: 'compass',
    context: 'News article: “Cities are rethinking street trees as summer heat records continue. Researchers found that shaded blocks can be several degrees cooler, but benefits vary with canopy coverage, pavement, and building shape. The report recommends prioritizing neighborhoods with the least existing shade.”',
    title: 'Why cities are planting for shade',
    body: 'A new urban climate report finds that blocks with mature tree cover can feel several degrees cooler during heat waves. Researchers say the effect depends on canopy coverage, pavement, and nearby buildings.\n\nThe report recommends prioritizing neighborhoods with the least existing shade, where residents face the greatest heat exposure.',
  },
  {
    id: 'mail',
    name: 'Mail',
    icon: 'mail',
    context: 'Email from profesora Elena García in Spanish: “Hola, la reunión del proyecto se ha cambiado al jueves a las diez. Por favor, envía el borrador antes del miércoles por la tarde. Si necesitas más tiempo, avísame hoy.”',
    title: 'Reunión del proyecto',
    body: 'De: Elena García\n\nHola, la reunión del proyecto se ha cambiado al jueves a las diez. Por favor, envía el borrador antes del miércoles por la tarde. Si necesitas más tiempo, avísame hoy.\n\nGracias,\nElena',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    icon: 'camera',
    context: 'Instagram post showing a weekend coastal trail, with a caption: “Took the long way back. Worth every step. 🌊”.',
    title: 'Coastal weekend',
    body: 'Weekend photo · @alexmiles\n\n“Took the long way back. Worth every step. 🌊”\n\nA bright coastal trail with ocean views, rocky shoreline, and late-afternoon light.',
  },
  {
    id: 'notes',
    name: 'Notes',
    icon: 'document-text',
    context: 'Meeting notes: launch checklist includes finish onboarding copy, test email sign-in, review mobile screenshots, and send the beta invite Friday. Priya owns onboarding copy; Sam tests sign-in; due dates are not assigned for the review items.',
    title: 'Beta launch checklist',
    body: '• Finish onboarding copy — Priya\n• Test email sign-in — Sam\n• Review mobile screenshots\n• Send beta invite Friday',
  },
  {
    id: 'maps',
    name: 'Maps',
    icon: 'map',
    context: 'Map view of a downtown area with a pinned destination named Juniper Cafe, 18 minutes away by walking. A riverside path is marked as a route option.',
    title: 'Juniper Cafe',
    body: '18 min · Walk\n\nA riverside path is available and avoids the busiest downtown blocks.',
  },
  {
    id: 'settings',
    name: 'Settings',
    icon: 'settings',
    context: 'Phone settings screen listing Wi-Fi connected, notifications enabled, display brightness at 65%, and battery at 72%.',
    title: 'Settings',
    body: 'Wi-Fi · Connected\nNotifications · Enabled\nDisplay brightness · 65%\nBattery · 72%',
  },
];

const dockApps: DemoAppId[] = ['messages', 'safari', 'mail', 'notes'];
const spring = { damping: 20, stiffness: 260, mass: 0.8 };

function formatResponse(response: CueResponse) {
  if (response.mode === 'summarize') {
    return `## TL;DR\n${response.tldr}\n\n## Key takeaways\n${response.bullets.map((item) => `- ${item}`).join('\n')}`;
  }
  if (response.mode === 'chat_rizz') {
    return `${response.replies.map((reply, index) => `${index + 1}. ${reply}`).join('\n')}\n\n**Cue’s tip:** ${response.tip}`;
  }
  return response.answer;
}

function DemoAppBody({
  app,
  theme,
}: {
  app: DemoApp;
  theme: ReturnType<typeof useCueTheme>['theme'];
}) {
  if (app.id === 'messages') {
    return (
      <View style={styles.chatContent}>
        <Text style={[styles.phoneTimestamp, { color: theme.textSecondary }]}>TODAY 4:12 PM</Text>
        <View style={[styles.chatBubble, styles.incomingBubble, { backgroundColor: theme.surface }]}>
          <Text style={[styles.phoneBody, { color: theme.textPrimary }]}>
            We should do something spontaneous this weekend.
          </Text>
        </View>
        <View style={[styles.chatBubble, styles.incomingBubble, { backgroundColor: theme.surface }]}>
          <Text style={[styles.phoneBody, { color: theme.textPrimary }]}>
            I’m in, but someone else has to pick the plan this time 😅
          </Text>
        </View>
        <View style={[styles.chatBubble, styles.incomingBubble, { backgroundColor: theme.surface }]}>
          <Text style={[styles.phoneBody, { color: theme.textPrimary }]}>
            Cue, you’re usually good at this. Any ideas?
          </Text>
        </View>
        <View style={styles.fakeMessageInput}>
          <Ionicons name="add-circle" size={24} color={theme.textSecondary} />
          <Text style={[styles.phoneBody, { color: theme.textPlaceholder }]}>iMessage</Text>
          <Ionicons name="mic" size={18} color={theme.textSecondary} />
        </View>
      </View>
    );
  }

  if (app.id === 'safari') {
    return (
      <View style={styles.articleContent}>
        <Text style={[styles.articleSource, { color: theme.accentPrimary }]}>THE DAILY BRIEF</Text>
        <Text style={[styles.articleTitle, { color: theme.textPrimary }]}>{app.title}</Text>
        <Text style={[styles.articleByline, { color: theme.textSecondary }]}>
          CLIMATE · 6 MIN READ · 4:02 PM
        </Text>
        <View style={[styles.articleImage, { backgroundColor: theme.surface }]}>
          <Ionicons name="leaf" size={56} color={theme.accentPrimary} />
          <Text style={[styles.articleImageCaption, { color: theme.textSecondary }]}>
            SHADE CHANGES THE CITY
          </Text>
        </View>
        <Text style={[styles.phoneBody, { color: theme.textPrimary }]}>{app.body}</Text>
      </View>
    );
  }

  if (app.id === 'mail') {
    return (
      <View style={styles.mailContent}>
        <Text style={[styles.mailSubject, { color: theme.textPrimary }]}>{app.title}</Text>
        <Text style={[styles.phoneMeta, { color: theme.textSecondary }]}>
          Elena García · to me · 3:52 PM
        </Text>
        <View style={[styles.mailDivider, { backgroundColor: theme.borderSubtle }]} />
        <Text style={[styles.phoneBody, styles.mailBody, { color: theme.textPrimary }]}>
          {app.body}
        </Text>
        <Pressable style={[styles.mailReply, { backgroundColor: theme.surface }]}>
          <Ionicons name="arrow-undo-outline" size={18} color={theme.textSecondary} />
          <Text style={[styles.phoneMeta, { color: theme.textSecondary }]}>Reply</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.genericAppContent}>
      <View style={[styles.genericAppCard, { backgroundColor: theme.surface }]}>
        <Text style={[styles.appTitle, { color: theme.textPrimary }]}>{app.title}</Text>
        <Text style={[styles.phoneBody, { color: theme.textPrimary }]}>{app.body}</Text>
      </View>
      {app.id === 'gistme' ? (
        <View style={[styles.socialActions, { borderColor: theme.borderSubtle }]}>
          <Text style={[styles.phoneMeta, { color: theme.textSecondary }]}>♥ 28 likes</Text>
          <Text style={[styles.phoneMeta, { color: theme.textSecondary }]}>6 comments</Text>
        </View>
      ) : null}
    </View>
  );
}

export default function PlaygroundScreen() {
  const { theme } = useCueTheme();
  const { width, height } = useWindowDimensions();
  const phoneWidth = Math.min(370, width - 32);
  const phoneHeight = Math.min(phoneWidth * 2.12, height - 122);
  const displayWidth = phoneWidth - 14;
  const displayHeight = phoneHeight - 14;
  const phoneScreenRef = useRef<ComponentRef<typeof View> | null>(null);
  const [activeAppId, setActiveAppId] = useState<DemoAppId | 'home'>('home');
  const [copilotVisible, setCopilotVisible] = useState(false);
  const [response, setResponse] = useState<string>();
  const [activeTool, setActiveTool] = useState<CueToolId>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const app = demoApps.find((item) => item.id === activeAppId);
  const bubbleSize = 48;
  const bubbleX = useSharedValue(displayWidth - bubbleSize - 7);
  const bubbleY = useSharedValue(displayHeight * 0.53);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  const drag = usePanGesture({
    minDistance: 6,
    runOnJS: false,
    onActivate: () => {
      'worklet';
      startX.value = bubbleX.value;
      startY.value = bubbleY.value;
    },
    onUpdate: (event) => {
      'worklet';
      bubbleX.value = Math.max(
        0,
        Math.min(displayWidth - bubbleSize, startX.value + event.translationX),
      );
      bubbleY.value = Math.max(
        48,
        Math.min(displayHeight - bubbleSize - 20, startY.value + event.translationY),
      );
    },
    onDeactivate: () => {
      'worklet';
      bubbleX.value = withSpring(
        bubbleX.value < displayWidth / 2 ? 7 : displayWidth - bubbleSize - 7,
        spring,
      );
      bubbleY.value = withSpring(
        Math.max(48, Math.min(displayHeight - bubbleSize - 20, bubbleY.value)),
        spring,
      );
    },
  });

  const bubblePosition = useAnimatedStyle(() => ({
    transform: [{ translateX: bubbleX.value }, { translateY: bubbleY.value }],
  }));

  const runTool = async (toolId: CueToolId) => {
    if (busy) return;
    const tool = cueTools.find((item) => item.id === toolId);
    if (!tool) return;
    setBusy(true);
    setError('');
    setResponse(undefined);
    setActiveTool(toolId);
    try {
      const viewport = phoneScreenRef.current;
      if (!viewport) throw new Error('The iPhone preview is not ready to capture yet.');
      const imageBase64 = await captureRef(viewport, {
        format: 'jpg',
        quality: 0.72,
        result: 'data-uri',
      });
      if (!imageBase64.startsWith('data:image/')) {
        throw new Error('Cue could not capture the simulated iPhone screen.');
      }
      const result = await sendCueRequest({
        mode: tool.mode,
        userPrompt: tool.prompt,
        screenText:
          app?.context ??
          'Simulated iPhone home screen with the time and weather widget, app grid, and dock.',
        imageBase64,
      });
      setResponse(formatResponse(result.response));
    } catch (cause: unknown) {
      setError(getCueErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  const openApp = (id: DemoAppId) => {
    setActiveAppId(id);
    setCopilotVisible(false);
    setResponse(undefined);
    setError('');
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={[styles.backButton, { backgroundColor: theme.surface, borderColor: theme.borderSubtle }]}>
            <Ionicons name="chevron-back" size={20} color={theme.textPrimary} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>iPhone Playground</Text>
            <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
              Try Cue on a simulated screen
            </Text>
          </View>
        </View>
        <View style={styles.phoneStage}>
          <View
            style={[
              styles.deviceFrame,
              {
                width: phoneWidth,
                height: phoneHeight,
                backgroundColor: theme.surfacePressed,
                borderColor: theme.borderSubtle,
              },
            ]}>
            <View style={[styles.phoneBezel, { backgroundColor: theme.background }]}>
              <View
                ref={phoneScreenRef}
                collapsable={false}
                style={[styles.phoneDisplay, { width: displayWidth, height: displayHeight }]}>
                <LinearGradient
                  colors={[
                    theme.background,
                    activeAppId === 'home' ? tokens.colors.effects.cosmicGlow : theme.background,
                    theme.background,
                  ]}
                  locations={[0, 0.45, 1]}
                  start={{ x: 0.1, y: 0 }}
                  end={{ x: 0.9, y: 1 }}
                  style={styles.phoneWallpaper}>
                  <View style={styles.statusBar}>
                    <Text style={[styles.statusTime, { color: theme.textPrimary }]}>4:15</Text>
                    <View style={styles.statusIcons}>
                      <Ionicons name="cellular" size={13} color={theme.textPrimary} />
                      <Ionicons name="wifi" size={14} color={theme.textPrimary} />
                      <Ionicons name="battery-full" size={17} color={theme.textPrimary} />
                    </View>
                  </View>
                  <View
                    style={[
                      styles.dynamicIsland,
                      { backgroundColor: tokens.colors.dark.canvas },
                    ]}
                  />
                  {activeAppId === 'home' ? (
                    <View style={styles.homeScreenContent}>
                      <View style={styles.widget}>
                        <Text style={[styles.widgetDate, { color: theme.textSecondary }]}>MONDAY, DECEMBER 14</Text>
                        <Text style={[styles.widgetTime, { color: theme.textPrimary }]}>4:15</Text>
                        <Text style={[styles.widgetWeather, { color: theme.textSecondary }]}>
                          Cupertino · 68° · Mostly clear
                        </Text>
                      </View>
                      <View style={styles.appGrid}>
                        {demoApps.map((item) => (
                          <Pressable
                            key={item.id}
                            accessibilityRole="button"
                            accessibilityLabel={`Open ${item.name}`}
                            onPress={() => openApp(item.id)}
                            style={styles.appIconCell}>
                            <View style={[styles.appIcon, { backgroundColor: theme.surfaceElevated }]}>
                              <Ionicons
                                name={item.icon}
                                size={25}
                                color={item.id === 'safari' || item.id === 'maps' ? theme.accentPrimary : theme.textPrimary}
                              />
                            </View>
                            <Text numberOfLines={1} style={[styles.appLabel, { color: theme.textPrimary }]}>
                              {item.name}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                      <View style={[styles.dock, { backgroundColor: theme.surfaceElevated, borderColor: theme.borderSubtle }]}>
                        {dockApps.map((id) => {
                          const dockApp = demoApps.find((item) => item.id === id);
                          if (!dockApp) return null;
                          return (
                            <Pressable
                              key={id}
                              accessibilityRole="button"
                              accessibilityLabel={`Open ${dockApp.name}`}
                              onPress={() => openApp(id)}
                              style={[styles.dockIcon, { backgroundColor: theme.surface }]}>
                              <Ionicons name={dockApp.icon} size={22} color={theme.textPrimary} />
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ) : app ? (
                    <View style={styles.appScreen}>
                      <View style={styles.appHeader}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Return to iPhone home screen"
                          onPress={() => setActiveAppId('home')}
                          style={styles.appBack}>
                          <Ionicons name="chevron-back" size={17} color={theme.accentPrimary} />
                          <Text style={[styles.appBackText, { color: theme.accentPrimary }]}>Home</Text>
                        </Pressable>
                        <Text style={[styles.appHeaderTitle, { color: theme.textPrimary }]}>{app.name}</Text>
                        <View style={styles.headerSpacer} />
                      </View>
                      <ScrollView
                        style={styles.appScroll}
                        contentContainerStyle={styles.appScrollContent}
                        showsVerticalScrollIndicator={false}>
                        <DemoAppBody app={app} theme={theme} />
                      </ScrollView>
                    </View>
                  ) : null}
                  <View style={[styles.homeIndicator, { backgroundColor: theme.textPrimary }]} />
                </LinearGradient>
              </View>
              {copilotVisible ? (
                <>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close Cue co-pilot"
                    onPress={() => setCopilotVisible(false)}
                    style={styles.coPilotScrim}
                  />
                  <View
                    style={[
                      styles.coPilotPanel,
                      { backgroundColor: theme.surfaceElevated, borderColor: theme.borderSubtle },
                    ]}>
                    <View style={styles.coPilotHeading}>
                      <View style={styles.coPilotTitleGroup}>
                        <CueOrb size={26} mood="curious" accessibilityLabel="Cue" />
                        <View>
                          <Text style={[styles.coPilotTitle, { color: theme.textPrimary }]}>Cue</Text>
                          <Text style={[styles.coPilotSubtitle, { color: theme.textSecondary }]}>
                            This iPhone screen is your context
                          </Text>
                        </View>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Close Cue co-pilot"
                        onPress={() => setCopilotVisible(false)}>
                        <Ionicons name="close" size={20} color={theme.textSecondary} />
                      </Pressable>
                    </View>
                    <ScrollView
                      horizontal
                      contentContainerStyle={styles.toolChips}
                      showsHorizontalScrollIndicator={false}>
                      {(['summarize', 'reply-helper', 'translate', 'explain', 'fact-check'] as CueToolId[]).map((id) => {
                        const tool = cueTools.find((item) => item.id === id);
                        if (!tool) return null;
                        return (
                          <Pressable
                            key={id}
                            accessibilityRole="button"
                            accessibilityLabel={`${tool.emoji} ${tool.title}`}
                            disabled={busy}
                            onPress={() => void runTool(id)}
                            style={[
                              styles.toolChip,
                              {
                                backgroundColor: activeTool === id ? theme.ai.softTint : theme.surface,
                                borderColor: activeTool === id ? theme.accentPrimary : theme.borderSubtle,
                              },
                            ]}>
                            <Text style={styles.toolEmoji}>{tool.emoji}</Text>
                            <Text style={[styles.toolChipLabel, { color: theme.textPrimary }]}>
                              {tool.title.split(' / ')[0]}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                    {busy ? (
                      <View style={styles.loadingRow}>
                        <ActivityIndicator color={theme.accentPrimary} />
                        <Text style={[styles.coPilotSubtitle, { color: theme.textSecondary }]}>
                          Capturing this iPhone screen and asking Cue…
                        </Text>
                      </View>
                    ) : null}
                    {error ? (
                      <Text accessibilityRole="alert" style={[styles.errorText, { color: theme.warning }]}>
                        {error}
                      </Text>
                    ) : null}
                    {response ? (
                      <ScrollView style={styles.responseScroll} showsVerticalScrollIndicator={false}>
                        <RichMessageContent content={response} />
                      </ScrollView>
                    ) : (
                      <Text style={[styles.coPilotHint, { color: theme.textSecondary }]}>
                        Choose a tool to capture the simulated screen and run a real Cue analysis.
                      </Text>
                    )}
                  </View>
                </>
              ) : null}
              {!copilotVisible ? (
                <View style={styles.bubbleLayer} pointerEvents="box-none">
                  <GestureDetector gesture={drag}>
                    <Animated.View style={[styles.bubblePosition, bubblePosition]}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Open Cue co-pilot"
                        onPress={() => setCopilotVisible(true)}>
                        <CueOrb
                          size={bubbleSize}
                          mood={app ? 'curious' : 'idle'}
                          interactive={false}
                          accessibilityLabel="Cue floating bubble"
                        />
                      </Pressable>
                    </Animated.View>
                  </GestureDetector>
                </View>
              ) : null}
            </View>
          </View>
        </View>
        <Text style={[styles.footerHint, { color: theme.textSecondary }]}>
          Open an app, drag Cue to either edge, then tap the orb.
        </Text>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    paddingHorizontal: tokens.spacing.screen,
  },
  header: {
    minHeight: 53,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.md,
  },
  backButton: {
    width: 38,
    height: 38,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: tokens.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCopy: { flex: 1 },
  headerTitle: { fontFamily: typography.displayMedium, fontSize: 16 },
  headerSubtitle: { fontFamily: typography.body, fontSize: 11, marginTop: 2 },
  phoneStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: tokens.spacing.xs,
  },
  deviceFrame: {
    borderWidth: 1,
    borderRadius: 47,
    borderCurve: 'continuous',
    padding: 6,
    shadowColor: tokens.colors.effects.shadow,
    shadowOpacity: 0.45,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 15 },
    elevation: 10,
  },
  phoneBezel: {
    flex: 1,
    borderRadius: 40,
    borderCurve: 'continuous',
    padding: 1,
    overflow: 'hidden',
  },
  phoneDisplay: {
    flex: 1,
    borderRadius: 39,
    overflow: 'hidden',
    position: 'relative',
  },
  phoneWallpaper: {
    flex: 1,
    paddingTop: 6,
    paddingHorizontal: 15,
    overflow: 'hidden',
  },
  statusBar: {
    height: 29,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 11,
    zIndex: 2,
  },
  statusTime: { fontFamily: typography.bodyBold, fontSize: 11 },
  statusIcons: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dynamicIsland: {
    position: 'absolute',
    alignSelf: 'center',
    top: 5,
    width: 92,
    height: 25,
    borderRadius: tokens.radius.pill,
    zIndex: 3,
  },
  homeScreenContent: { flex: 1, justifyContent: 'space-between', paddingTop: 13, paddingBottom: 27 },
  widget: {
    minHeight: 103,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.colors.effects.glassBorderDark,
    borderRadius: tokens.radius.lg,
    backgroundColor: tokens.colors.effects.glassDarkBottom,
    padding: 13,
    justifyContent: 'center',
  },
  widgetDate: { fontFamily: typography.mono, fontSize: 7, letterSpacing: 0.4 },
  widgetTime: { fontFamily: typography.display, fontSize: 34, lineHeight: 39 },
  widgetWeather: { fontFamily: typography.body, fontSize: 10 },
  appGrid: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignContent: 'center',
    rowGap: 16,
    paddingVertical: 13,
  },
  appIconCell: {
    width: '25%',
    alignItems: 'center',
    gap: 5,
  },
  appIcon: {
    width: 47,
    height: 47,
    borderRadius: 14,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.colors.effects.glassBorderDark,
  },
  appLabel: { maxWidth: '100%', fontFamily: typography.body, fontSize: 8, textAlign: 'center' },
  dock: {
    minHeight: 64,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: tokens.radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: 5,
  },
  dockIcon: {
    width: 45,
    height: 45,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeIndicator: {
    position: 'absolute',
    bottom: 7,
    alignSelf: 'center',
    width: 88,
    height: 4,
    borderRadius: tokens.radius.pill,
    opacity: 0.74,
  },
  appScreen: { flex: 1, paddingTop: 5, paddingBottom: 26 },
  appHeader: {
    minHeight: 41,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  appBack: { flexDirection: 'row', alignItems: 'center', minWidth: 60 },
  appBackText: { fontFamily: typography.body, fontSize: 10 },
  appHeaderTitle: { fontFamily: typography.bodyBold, fontSize: 12 },
  headerSpacer: { width: 60 },
  appScroll: { flex: 1 },
  appScrollContent: { flexGrow: 1, paddingTop: 10, paddingBottom: 10 },
  chatContent: { flex: 1, justifyContent: 'flex-end', gap: 9, paddingBottom: 8 },
  phoneTimestamp: { alignSelf: 'center', fontFamily: typography.body, fontSize: 8, marginBottom: 6 },
  chatBubble: { maxWidth: '88%', paddingHorizontal: 11, paddingVertical: 9, borderRadius: 17 },
  incomingBubble: { alignSelf: 'flex-start', borderBottomLeftRadius: 5 },
  phoneBody: { fontFamily: typography.body, fontSize: 12, lineHeight: 18 },
  fakeMessageInput: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 6,
    marginTop: 8,
  },
  articleContent: { gap: 12 },
  articleSource: { fontFamily: typography.mono, fontSize: 8, letterSpacing: 0.8 },
  articleTitle: { fontFamily: typography.displayMedium, fontSize: 23, lineHeight: 27 },
  articleByline: { fontFamily: typography.mono, fontSize: 7 },
  articleImage: {
    minHeight: 128,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radius.md,
    gap: 7,
  },
  articleImageCaption: { fontFamily: typography.mono, fontSize: 7, letterSpacing: 0.5 },
  mailContent: { flex: 1, paddingTop: 10 },
  mailSubject: { fontFamily: typography.displayMedium, fontSize: 20, lineHeight: 26 },
  phoneMeta: { fontFamily: typography.body, fontSize: 9, lineHeight: 15 },
  mailDivider: { height: StyleSheet.hairlineWidth, marginVertical: 15 },
  mailBody: { lineHeight: 22 },
  mailReply: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: tokens.radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 22,
  },
  genericAppContent: { flex: 1, justifyContent: 'center', gap: 11 },
  genericAppCard: { borderRadius: tokens.radius.lg, padding: 14, gap: 9 },
  appTitle: { fontFamily: typography.displayMedium, fontSize: 18 },
  socialActions: {
    minHeight: 37,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  bubbleLayer: { ...StyleSheet.absoluteFill, zIndex: 10 },
  bubblePosition: { position: 'absolute', left: 0, top: 0 },
  coPilotScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: tokens.colors.effects.backdrop,
    zIndex: 15,
  },
  coPilotPanel: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 14,
    maxHeight: '59%',
    minHeight: 218,
    zIndex: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 26,
    borderCurve: 'continuous',
    padding: 13,
    gap: 10,
  },
  coPilotHeading: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  coPilotTitleGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  coPilotTitle: { fontFamily: typography.bodyBold, fontSize: 13 },
  coPilotSubtitle: { fontFamily: typography.body, fontSize: 9, lineHeight: 14 },
  toolChips: { gap: 7, paddingVertical: 2 },
  toolChip: {
    minHeight: 35,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: tokens.radius.pill,
  },
  toolEmoji: { fontSize: 13 },
  toolChipLabel: { fontFamily: typography.bodyMedium, fontSize: 9 },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorText: { fontFamily: typography.body, fontSize: 10, lineHeight: 15 },
  responseScroll: { flex: 1 },
  coPilotHint: { fontFamily: typography.body, fontSize: 10, lineHeight: 15, paddingVertical: 4 },
  footerHint: {
    minHeight: 33,
    textAlign: 'center',
    fontFamily: typography.body,
    fontSize: 10,
  },
});
