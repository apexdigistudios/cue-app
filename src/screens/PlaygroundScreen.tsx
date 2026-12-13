import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import CueBottomModal from '@/components/CueBottomModal';
import { CueEdgeOrb } from '@/components/CueEdgeOrb';
import { useCueTheme } from '@/theme/ThemeProvider';
import { tokens } from '@/theme/tokens';
import { typography } from '@/theme/typography';

type IconName = ComponentProps<typeof Ionicons>['name'];
type ScenarioId = 'chat' | 'movie' | 'reading';
type CueContext = 'chat' | 'movie' | 'reading' | 'image' | 'general';
type Scenario = {
  id: ScenarioId;
  title: string;
  context: CueContext;
  screenText: string;
  icon: IconName;
  label: string;
};

const scenarios: Scenario[] = [
  {
    id: 'chat',
    title: 'A conversation',
    context: 'chat',
    screenText:
      'Chat with Maya. Message: “You said you know a place with the best late-night noodles 👀”. Reply: “I might have mentioned that...”. New message: “So when are you taking me?”',
    icon: 'chatbubble-ellipses-outline',
    label: 'CHAT',
  },
  {
    id: 'movie',
    title: 'A movie scene',
    context: 'movie',
    screenText:
      'A movie scene titled The Last Light, scene 04 at 01:28:16. A quiet moment before the storm, with a moon over a dark mountain landscape.',
    icon: 'film-outline',
    label: 'VIDEO',
  },
  {
    id: 'reading',
    title: 'A story in progress',
    context: 'reading',
    screenText:
      'Chapter 08, The Turning Point, from A Map of Quiet Things. A character expected a clear choice but instead made a small adjustment, one step to the left, while listening to rain. By morning the street had dried, but the decision remained.',
    icon: 'book-outline',
    label: 'READING',
  },
];

function ChatMock({ theme }: { theme: ReturnType<typeof useCueTheme>['theme'] }) {
  return (
    <View style={styles.chatMock}>
      <View style={[styles.chatHeader, { borderBottomColor: theme.borderSubtle }]}>
        <View style={[styles.avatar, { backgroundColor: theme.surface }]}>
          <Text style={[styles.avatarText, { color: theme.textPrimary }]}>M</Text>
        </View>
        <View>
          <Text style={[styles.contactName, { color: theme.textPrimary }]}>Maya</Text>
          <Text style={[styles.contactStatus, { color: theme.success }]}>online now</Text>
        </View>
        <Ionicons name="ellipsis-horizontal" size={19} color={theme.textSecondary} />
      </View>
      <Text style={[styles.chatTime, { color: theme.textSecondary }]}>TODAY · 8:42 PM</Text>
      <View style={[styles.message, styles.incoming, { backgroundColor: theme.surface }]}>
        <Text style={[styles.messageText, { color: theme.textPrimary }]}>
          You said you know a place with the best late-night noodles 👀
        </Text>
      </View>
      <View
        style={[
          styles.message,
          styles.outgoing,
          { backgroundColor: theme.surfacePressed },
        ]}>
        <Text style={[styles.messageText, { color: theme.textPrimary }]}>
          I might have mentioned that...
        </Text>
      </View>
      <View style={[styles.message, styles.incoming, { backgroundColor: theme.surface }]}>
        <Text style={[styles.messageText, { color: theme.textPrimary }]}>
          So when are you taking me?
        </Text>
      </View>
      <Text style={[styles.chatHint, { color: theme.textSecondary }]}>
        Cue can help you find a reply that feels like you.
      </Text>
    </View>
  );
}

function MovieMock({ theme }: { theme: ReturnType<typeof useCueTheme>['theme'] }) {
  return (
    <View style={styles.movieMock}>
      <LinearGradient
        colors={tokens.colors.effects.sceneGradient}
        locations={[0, 0.42, 0.78, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.movieFrame}>
        <View style={styles.moon} />
        <View style={[styles.mountain, styles.mountainFar]} />
        <View style={[styles.mountain, styles.mountainNear]} />
        <View style={styles.movieCaption}>
          <View style={styles.playCircle}>
            <Ionicons name="play" size={16} color={tokens.ai.onAccent} />
          </View>
          <Text style={styles.movieCaptionText}>A QUIET MOMENT BEFORE THE STORM</Text>
        </View>
      </LinearGradient>
      <View style={styles.movieMeta}>
        <View style={styles.movieLineGroup}>
          <Text style={[styles.movieTitle, { color: theme.textPrimary }]}>The Last Light</Text>
          <Text style={[styles.movieSubtitle, { color: theme.textSecondary }]}>
            Scene 04 · 01:28:16
          </Text>
        </View>
        <Ionicons name="volume-medium-outline" size={18} color={theme.textSecondary} />
      </View>
      <View style={[styles.progressTrack, { backgroundColor: theme.borderSubtle }]}>
        <View style={[styles.progressFill, { backgroundColor: theme.textPrimary }]} />
      </View>
      <Text style={[styles.movieHint, { color: theme.textSecondary }]}>
        Ask Cue about the scene, a detail, or what happens next.
      </Text>
    </View>
  );
}

function ReadingMock({ theme }: { theme: ReturnType<typeof useCueTheme>['theme'] }) {
  return (
    <View style={[styles.readingMock, { backgroundColor: theme.surface }]}>
      <Text style={[styles.readingKicker, { color: theme.accentPrimary }]}>
        CHAPTER 08 · THE TURNING POINT
      </Text>
      <Text style={[styles.readingTitle, { color: theme.textPrimary }]}>
        The shape of a small decision
      </Text>
      <Text style={[styles.readingByline, { color: theme.textSecondary }]}>
        FROM “A MAP OF QUIET THINGS”
      </Text>
      <Text style={[styles.readingBody, { color: theme.textPrimary }]}>
        {'She had expected the choice to announce itself: a clear before and after, a door swinging open. Instead, it arrived as a small adjustment. One step to the left. A pause long enough to hear the rain change its mind.'}
      </Text>
      <Text style={[styles.readingBody, { color: theme.textPrimary }]}>
        {'By morning, the street had dried. The decision remained.'}
      </Text>
      <View style={[styles.readingRule, { backgroundColor: theme.borderSubtle }]} />
      <Text style={[styles.readingHint, { color: theme.textSecondary }]}>
        Cue can explain a passage or pull out the main idea.
      </Text>
    </View>
  );
}

export default function PlaygroundScreen() {
  const { theme, edgeOrbEnabled, setEdgeOrbEnabled } = useCueTheme();
  const [scenarioId, setScenarioId] = useState<ScenarioId>('chat');
  const [modalVisible, setModalVisible] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const scenario = scenarios.find((item) => item.id === scenarioId) ?? scenarios[0];

  const setOrbEnabled = (enabled: boolean) => {
    setSaveError(null);
    void setEdgeOrbEnabled(enabled).catch((error: unknown) => {
      setSaveError(error instanceof Error ? error.message : 'Could not save Edge Orb settings.');
    });
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={[styles.backButton, { backgroundColor: theme.surface }]}>
            <Ionicons name="chevron-back" size={21} color={theme.textPrimary} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>Screen Playground</Text>
            <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
              Try Cue over a screen
            </Text>
          </View>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.scenarioSelector}>
          {scenarios.map((item) => {
            const selected = item.id === scenarioId;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  setScenarioId(item.id);
                  setModalVisible(false);
                }}
                style={[
                  styles.scenarioButton,
                  {
                    backgroundColor: selected ? theme.surfaceElevated : theme.surface,
                    borderColor: selected ? theme.accentPrimary : theme.borderSubtle,
                  },
                ]}>
                <Ionicons
                  name={item.icon}
                  size={15}
                  color={selected ? theme.accentPrimary : theme.textSecondary}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.scenarioButtonText,
                    { color: selected ? theme.textPrimary : theme.textSecondary },
                  ]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.screenContent}
          showsVerticalScrollIndicator={false}>
          <View style={styles.contextHeading}>
            <View>
              <Text style={[styles.contextKicker, { color: theme.accentPrimary }]}>
                LIVE CONTEXT PREVIEW
              </Text>
              <Text style={[styles.contextTitle, { color: theme.textPrimary }]}>
                {scenario.title}
              </Text>
            </View>
            <View style={[styles.liveBadge, { backgroundColor: theme.surfaceElevated }]}>
              <View style={[styles.liveDot, { backgroundColor: theme.success }]} />
              <Text style={[styles.liveText, { color: theme.textSecondary }]}>DEMO</Text>
            </View>
          </View>

          <View
            style={[
              styles.mockScreen,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.borderSubtle },
            ]}>
            {scenarioId === 'chat' ? (
              <ChatMock theme={theme} />
            ) : scenarioId === 'movie' ? (
              <MovieMock theme={theme} />
            ) : (
              <ReadingMock theme={theme} />
            )}
          </View>

          <View style={[styles.contextTip, { backgroundColor: theme.surface }]}>
            <Ionicons name="sparkles-outline" size={17} color={theme.accentPrimary} />
            <Text style={[styles.contextTipText, { color: theme.textSecondary }]}>
              Tap the glass orb at the screen edge to ask Cue about this example.
            </Text>
          </View>

          {!edgeOrbEnabled ? (
            <View
              style={[
                styles.permissionCard,
                { backgroundColor: theme.surfaceElevated, borderColor: theme.borderSubtle },
              ]}>
              <View style={styles.permissionCopy}>
                <Text style={[styles.permissionTitle, { color: theme.textPrimary }]}>
                  Enable Edge Orb for this demo
                </Text>
                <Text style={[styles.permissionDescription, { color: theme.textSecondary }]}>
                  This only saves your preview preference.
                </Text>
              </View>
              <Switch
                value={edgeOrbEnabled}
                onValueChange={setOrbEnabled}
                trackColor={{ false: theme.borderSubtle, true: theme.textPrimary }}
                thumbColor={theme.surfaceElevated}
                accessibilityLabel="Enable Edge Orb for the playground"
              />
            </View>
          ) : null}
          {saveError ? (
            <Text accessibilityRole="alert" style={[styles.error, { color: theme.warning }]}>
              {saveError}
            </Text>
          ) : null}
        </ScrollView>

        <View style={[styles.bottomHint, { borderTopColor: theme.borderSubtle }]}>
          <Ionicons name="hand-left-outline" size={16} color={theme.accentPrimary} />
          <Text style={[styles.bottomHintText, { color: theme.textSecondary }]}>
            Drag Cue to dock it. Tap to open.
          </Text>
        </View>
      </SafeAreaView>

      <CueEdgeOrb
        enabled={edgeOrbEnabled}
        awake={modalVisible}
        mood={scenarioId === 'chat' ? 'rizz' : scenarioId === 'movie' ? 'curious' : 'thinking'}
        onPress={() => setModalVisible(true)}
      />
      <CueBottomModal
        visible={modalVisible}
        context={scenario.context}
        screenText={scenario.screenText}
        onClose={() => setModalVisible(false)}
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
    paddingHorizontal: 20,
  },
  header: {
    minHeight: 57,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    width: 39,
    height: 39,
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
    marginTop: 1,
  },
  headerSpacer: {
    width: 39,
  },
  scenarioSelector: {
    flexDirection: 'row',
    gap: 7,
    paddingVertical: 9,
  },
  scenarioButton: {
    flex: 1,
    minHeight: 39,
    borderRadius: 15,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 5,
  },
  scenarioButtonText: {
    fontFamily: typography.mono,
    fontSize: 7,
    letterSpacing: 0.15,
  },
  scroll: {
    flex: 1,
  },
  screenContent: {
    flexGrow: 1,
    paddingTop: 14,
    paddingBottom: 20,
  },
  contextHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 13,
  },
  contextKicker: {
    fontFamily: typography.mono,
    fontSize: 8,
    letterSpacing: 0.6,
  },
  contextTitle: {
    fontFamily: typography.display,
    fontSize: 22,
    letterSpacing: -0.6,
    marginTop: 4,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 12,
    paddingVertical: 7,
    paddingHorizontal: 9,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  liveText: {
    fontFamily: typography.mono,
    fontSize: 7,
    letterSpacing: 0.5,
  },
  mockScreen: {
    minHeight: 300,
    borderWidth: 1,
    borderRadius: 24,
    borderCurve: 'continuous',
    padding: 13,
    shadowColor: tokens.colors.effects.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 3,
  },
  chatMock: {
    flex: 1,
  },
  chatHeader: {
    minHeight: 53,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 1,
    paddingBottom: 10,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: typography.bodyBold,
    fontSize: 14,
  },
  contactName: {
    fontFamily: typography.bodyMedium,
    fontSize: 13,
  },
  contactStatus: {
    fontFamily: typography.body,
    fontSize: 12,
    marginTop: 2,
  },
  chatTime: {
    fontFamily: typography.mono,
    fontSize: 7,
    textAlign: 'center',
    marginTop: 15,
    marginBottom: 14,
  },
  message: {
    maxWidth: '83%',
    borderRadius: 16,
    borderCurve: 'continuous',
    marginBottom: 9,
    overflow: 'hidden',
  },
  incoming: {
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 5,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  outgoing: {
    alignSelf: 'flex-end',
    borderBottomRightRadius: 5,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  messageText: {
    fontFamily: typography.body,
    fontSize: 14,
    lineHeight: 20,
  },
  chatHint: {
    fontFamily: typography.body,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 9,
    textAlign: 'center',
  },
  movieMock: {
    flex: 1,
  },
  movieFrame: {
    flex: 1,
    minHeight: 205,
    borderRadius: 17,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  moon: {
    position: 'absolute',
    right: '16%',
    top: '16%',
    width: 47,
    height: 47,
    borderRadius: 24,
    backgroundColor: tokens.colors.effects.sceneMoon,
    shadowColor: tokens.ai.onAccent,
    shadowOpacity: 0.7,
    shadowRadius: 28,
  },
  mountain: {
    position: 'absolute',
    bottom: 0,
    width: '120%',
    height: '48%',
    borderTopLeftRadius: 80,
    borderTopRightRadius: 90,
  },
  mountainFar: {
    left: '-18%',
    backgroundColor: tokens.colors.effects.sceneFarMountain,
    transform: [{ rotate: '-8deg' }],
  },
  mountainNear: {
    right: '-21%',
    height: '32%',
    backgroundColor: tokens.colors.effects.sceneNearMountain,
    transform: [{ rotate: '7deg' }],
  },
  movieCaption: {
    zIndex: 1,
    alignItems: 'center',
    paddingBottom: 15,
    gap: 9,
  },
  playCircle: {
    width: 39,
    height: 39,
    borderRadius: 20,
    backgroundColor: tokens.colors.effects.scenePlaySurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  movieCaptionText: {
    color: tokens.colors.effects.sceneCaption,
    fontFamily: typography.mono,
    fontSize: 7,
    letterSpacing: 0.5,
  },
  movieMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
  },
  movieLineGroup: {
    gap: 3,
  },
  movieTitle: {
    fontFamily: typography.bodyMedium,
    fontSize: 11,
  },
  movieSubtitle: {
    fontFamily: typography.body,
    fontSize: 8,
  },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    marginTop: 10,
  },
  progressFill: {
    width: '42%',
    height: '100%',
    borderRadius: 2,
  },
  movieHint: {
    fontFamily: typography.body,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 12,
  },
  readingMock: {
    flex: 1,
    borderRadius: 17,
    paddingHorizontal: 19,
    paddingVertical: 25,
    justifyContent: 'center',
  },
  readingKicker: {
    fontFamily: typography.mono,
    fontSize: 7,
    letterSpacing: 0.6,
    marginBottom: 13,
  },
  readingTitle: {
    fontFamily: typography.displayMedium,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.5,
  },
  readingByline: {
    fontFamily: typography.mono,
    fontSize: 7,
    letterSpacing: 0.35,
    marginTop: 9,
    marginBottom: 19,
  },
  readingBody: {
    fontFamily: typography.body,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 12,
  },
  readingRule: {
    height: 1,
    marginTop: 3,
    marginBottom: 11,
  },
  readingHint: {
    fontFamily: typography.body,
    fontSize: 13,
    lineHeight: 18,
  },
  contextTip: {
    minHeight: 46,
    borderRadius: 15,
    paddingHorizontal: 12,
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  contextTipText: {
    flex: 1,
    fontFamily: typography.body,
    fontSize: 13,
    lineHeight: 18,
  },
  permissionCard: {
    minHeight: 68,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  permissionCopy: {
    flex: 1,
  },
  permissionTitle: {
    fontFamily: typography.bodyMedium,
    fontSize: 10,
  },
  permissionDescription: {
    fontFamily: typography.body,
    fontSize: 12,
    marginTop: 3,
  },
  error: {
    fontFamily: typography.body,
    fontSize: 9,
    marginTop: 7,
  },
  bottomHint: {
    minHeight: 47,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  bottomHintText: {
    fontFamily: typography.body,
    fontSize: 12,
  },
});
