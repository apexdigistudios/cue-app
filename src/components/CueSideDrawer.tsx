import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutUp,
  LinearTransition,
  SlideInLeft,
  useReducedMotion,
} from 'react-native-reanimated';

import { PressableCard } from '@/components/PressableCard';
import { UtipalLogoMark } from '@/components/UtipalLogoMark';
import { env } from '@/config/env';
import { getAuthSession, signInWithGoogle, signOut, watchAuthSession } from '@/services/authService';
import {
  deleteStoredCueConversation,
  listCueConversations,
  type CueConversationSummary,
} from '@/services/chatHistory';
import { getCueErrorMessage } from '@/services/serviceErrors';
import { cueTools, type CueToolId } from '@/tools';
import { useCueTheme } from '@/theme/ThemeProvider';
import { type ThemeId } from '@/theme/colors';
import { tokens } from '@/theme/tokens';

type CueSideDrawerProps = {
  visible: boolean;
  busy: boolean;
  currentConversationId?: string;
  onClose: () => void;
  onNewChat: () => void;
  onSelectConversation: (conversationId: string) => Promise<void>;
  onSelectTool: (tool: CueToolId) => void;
};

const themeModes: { id: ThemeId; icon: 'moon-outline' | 'sunny-outline' | 'phone-portrait-outline' }[] = [
  { id: 'dark', icon: 'moon-outline' },
  { id: 'light', icon: 'sunny-outline' },
  { id: 'system', icon: 'phone-portrait-outline' },
];

function userLabel(session: Session | null) {
  if (!session) return 'Try Utipal without an account';
  const metadata = session.user.user_metadata;
  const name =
    typeof metadata.full_name === 'string'
      ? metadata.full_name
      : typeof metadata.name === 'string'
        ? metadata.name
        : '';
  return name || session.user.email || 'Utipal account';
}

function avatarUri(session: Session | null) {
  if (!session) return '';
  const metadata = session.user.user_metadata;
  return typeof metadata.avatar_url === 'string'
    ? metadata.avatar_url
    : typeof metadata.picture === 'string'
      ? metadata.picture
      : '';
}

export function CueSideDrawer({
  visible,
  busy,
  currentConversationId,
  onClose,
  onNewChat,
  onSelectConversation,
  onSelectTool,
}: CueSideDrawerProps) {
  const { theme, themeId, selectTheme } = useCueTheme();
  const reduceMotion = useReducedMotion();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [session, setSession] = useState<Session | null>(null);
  const [conversations, setConversations] = useState<CueConversationSummary[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [recentChatsExpanded, setRecentChatsExpanded] = useState(false);
  const [cueToolsExpanded, setCueToolsExpanded] = useState(false);
  const [error, setError] = useState('');
  const drawerWidth = Math.min(360, Math.min(width, 430));
  const visibleConversations = recentChatsExpanded ? conversations : conversations.slice(0, 3);
  const visibleTools = cueToolsExpanded ? cueTools : cueTools.slice(0, 4);
  useEffect(() => {
    if (!visible) return;
    let active = true;
    const refreshHistory = async () => {
      setHistoryLoading(true);
      try {
        const history = await listCueConversations();
        if (active) setConversations(history);
      } catch (cause: unknown) {
        if (active) setError(getCueErrorMessage(cause));
      } finally {
        if (active) setHistoryLoading(false);
      }
    };

    if (env.supabaseConfigured) {
      const unsubscribe = watchAuthSession((nextSession) => {
        if (active) {
          setSession(nextSession);
          void refreshHistory();
        }
      });
      void getAuthSession()
        .then((current) => {
          if (active) setSession(current);
        })
        .catch((cause: unknown) => {
          if (active) setError(getCueErrorMessage(cause));
        });
      void refreshHistory();
      return () => {
        active = false;
        unsubscribe();
      };
    }

    void refreshHistory();
    return () => {
      active = false;
    };
  }, [visible]);

  const selectThemeMode = async (nextTheme: ThemeId) => {
    setError('');
    try {
      await selectTheme(nextTheme);
    } catch (cause: unknown) {
      setError(getCueErrorMessage(cause));
    }
  };

  const runAuthAction = async () => {
    setActionLoading(true);
    setError('');
    try {
      if (session) {
        await signOut();
        setSession(null);
      } else {
        const signedIn = await signInWithGoogle();
        if (signedIn === false) return;
      }
    } catch (cause: unknown) {
      setError(getCueErrorMessage(cause));
    } finally {
      setActionLoading(false);
    }
  };

  const selectConversation = async (conversationId: string) => {
    setError('');
    try {
      await onSelectConversation(conversationId);
      onClose();
    } catch (cause: unknown) {
      setError(getCueErrorMessage(cause));
    }
  };

  const deleteConversation = async (conversationId: string) => {
    setError('');
    try {
      await deleteStoredCueConversation(conversationId);
      setConversations((current) => current.filter((item) => item.id !== conversationId));
      setConfirmDeleteId(null);
    } catch (cause: unknown) {
      setError(getCueErrorMessage(cause));
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <Animated.View
          entering={reduceMotion ? undefined : FadeIn.duration(150)}
          style={styles.backdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close navigation drawer"
            onPress={onClose}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <View style={styles.shell}>
          <Animated.View
            accessibilityViewIsModal
            entering={
              reduceMotion
                ? undefined
                : SlideInLeft
                    .springify()
                    .damping(tokens.springs.standard.damping)
                    .stiffness(tokens.springs.standard.stiffness)
            }
            style={[
              styles.panel,
              {
                width: drawerWidth,
                paddingTop: Math.max(insets.top, tokens.spacing.md),
                paddingBottom: Math.max(insets.bottom, tokens.spacing.md),
                backgroundColor: theme.background,
                borderColor: theme.borderSubtle,
              },
            ]}>
            <View style={styles.header}>
              <View style={styles.brandGroup}>
                <UtipalLogoMark size={24} color={theme.textPrimary} />
                <Text style={[styles.brand, { color: theme.textPrimary }]}>Utipal</Text>
              </View>
              <PressableCard
                accessibilityRole="button"
                accessibilityLabel="Close navigation drawer"
                onPress={onClose}
                style={[styles.closeButton, { backgroundColor: theme.surface }]}>
                <View style={styles.centered}>
                  <Ionicons name="close" size={18} color={theme.textSecondary} />
                </View>
              </PressableCard>
            </View>

            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              scrollEventThrottle={16}
              showsVerticalScrollIndicator={false}>
              <PressableCard
                accessibilityRole="button"
                accessibilityLabel="Start a new chat"
                onPress={() => {
                  onNewChat();
                  onClose();
                }}
                style={[
                  styles.newChatButton,
                  { backgroundColor: theme.surfaceElevated, borderColor: theme.borderSubtle },
                ]}>
                <View style={styles.newChatInner}>
                  <Ionicons name="create-outline" size={19} color={theme.textPrimary} />
                  <Text style={[styles.newChatLabel, { color: theme.textPrimary }]}>New Chat</Text>
                </View>
              </PressableCard>
              <PressableCard
                accessibilityRole="button"
                accessibilityLabel="Open the iPhone playground"
                onPress={() => {
                  onClose();
                  router.push('/playground');
                }}
                style={[
                  styles.quickLink,
                  { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
                ]}>
                <View style={styles.quickLinkInner}>
                  <Ionicons name="phone-portrait-outline" size={18} color={theme.textPrimary} />
                  <Text style={[styles.newChatLabel, { color: theme.textPrimary }]}>
                    iPhone Playground
                  </Text>
                  <Ionicons name="chevron-forward" size={15} color={theme.textSecondary} />
                </View>
              </PressableCard>

              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>Recent Chats</Text>
                {historyLoading ? <ActivityIndicator size="small" color={theme.textSecondary} /> : null}
              </View>
              {conversations.length ? (
                visibleConversations.map((conversation, index) => (
                  <Animated.View
                    key={conversation.id}
                    layout={LinearTransition.springify()
                      .damping(tokens.springs.standard.damping)
                      .stiffness(tokens.springs.standard.stiffness)}
                    entering={
                      !reduceMotion && index >= 3 ? FadeInDown.duration(180) : undefined
                    }
                    exiting={reduceMotion ? undefined : FadeOutUp.duration(130)}>
                    <View style={[styles.historyRow, { borderColor: theme.borderSubtle }]}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Open conversation: ${conversation.title}`}
                      accessibilityState={{ selected: currentConversationId === conversation.id }}
                      onPress={() => void selectConversation(conversation.id)}
                      style={[
                        styles.historySelect,
                        currentConversationId === conversation.id
                          ? { backgroundColor: theme.surface }
                          : null,
                      ]}>
                      <Ionicons
                        name="chatbubble-ellipses-outline"
                        size={16}
                        color={theme.textSecondary}
                      />
                      <Text
                        numberOfLines={1}
                        style={[styles.historyTitle, { color: theme.textPrimary }]}>
                        {conversation.title || 'New conversation'}
                      </Text>
                    </Pressable>
                    {confirmDeleteId === conversation.id ? (
                      <View style={styles.deleteConfirm}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Keep ${conversation.title}`}
                          onPress={() => setConfirmDeleteId(null)}>
                          <Text style={[styles.confirmLabel, { color: theme.textSecondary }]}>
                            Keep
                          </Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Delete ${conversation.title}`}
                          onPress={() => void deleteConversation(conversation.id)}>
                          <Text style={[styles.confirmLabel, { color: theme.warning }]}>Delete</Text>
                        </Pressable>
                      </View>
                    ) : (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Delete ${conversation.title}`}
                        onPress={() => setConfirmDeleteId(conversation.id)}
                        style={styles.deleteButton}>
                        <Ionicons name="trash-outline" size={16} color={theme.textSecondary} />
                      </Pressable>
                    )}
                    </View>
                  </Animated.View>
                ))
              ) : (
                <Text style={[styles.emptyHistory, { color: theme.textSecondary }]}>
                  {historyLoading ? 'Loading your chats…' : 'Your saved chats will appear here.'}
                </Text>
              )}
              {conversations.length > 3 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    recentChatsExpanded ? 'Show fewer recent chats' : 'Show more recent chats'
                  }
                  onPress={() => setRecentChatsExpanded((expanded) => !expanded)}
                  style={styles.listToggle}>
                  <Text style={[styles.listToggleText, { color: theme.textSecondary }]}>
                    {recentChatsExpanded
                      ? 'Show less'
                      : `Show more (${conversations.length - 3})`}
                  </Text>
                  <Animated.View
                    key={recentChatsExpanded ? 'recent-up' : 'recent-down'}
                    entering={reduceMotion ? undefined : FadeIn.duration(140)}
                    exiting={reduceMotion ? undefined : FadeOut.duration(100)}>
                    <Ionicons
                      name={recentChatsExpanded ? 'chevron-up' : 'chevron-down'}
                      size={15}
                      color={theme.textSecondary}
                    />
                  </Animated.View>
                </Pressable>
              ) : null}

              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>Utipal Tools</Text>
              </View>
              <View style={styles.toolsGrid}>
                {visibleTools.map((tool, index) => (
                  <Animated.View
                    key={tool.id}
                    layout={LinearTransition.springify()
                      .damping(tokens.springs.standard.damping)
                      .stiffness(tokens.springs.standard.stiffness)}
                    entering={
                      !reduceMotion && index >= 4 ? FadeInDown.duration(180) : undefined
                    }
                    exiting={reduceMotion ? undefined : FadeOutUp.duration(130)}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={tool.title}
                      disabled={busy}
                      onPress={() => {
                        onClose();
                        onSelectTool(tool.id);
                      }}
                      style={[
                        styles.toolButton,
                        { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
                        busy ? styles.disabled : null,
                      ]}>
                      <Ionicons
                        name={tool.icon}
                        size={18}
                        color={tokens.ai.toolTints[tool.tint]}
                        style={styles.toolIcon}
                      />
                      <Text numberOfLines={1} style={[styles.toolTitle, { color: theme.textPrimary }]}>
                        {tool.title}
                      </Text>
                    </Pressable>
                  </Animated.View>
                ))}
              </View>
              {cueTools.length > 4 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    cueToolsExpanded ? 'Show fewer Utipal tools' : 'Show more Utipal tools'
                  }
                  onPress={() => setCueToolsExpanded((expanded) => !expanded)}
                  style={styles.listToggle}>
                  <Text style={[styles.listToggleText, { color: theme.textSecondary }]}>
                    {cueToolsExpanded ? 'Show less' : `Show more (${cueTools.length - 4})`}
                  </Text>
                  <Animated.View
                    key={cueToolsExpanded ? 'tools-up' : 'tools-down'}
                    entering={reduceMotion ? undefined : FadeIn.duration(140)}
                    exiting={reduceMotion ? undefined : FadeOut.duration(100)}>
                    <Ionicons
                      name={cueToolsExpanded ? 'chevron-up' : 'chevron-down'}
                      size={15}
                      color={theme.textSecondary}
                    />
                  </Animated.View>
                </Pressable>
              ) : null}
              <Text style={[styles.toolHint, { color: theme.textSecondary }]}>
                Tools analyze Utipal&apos;s current view. Attach a screenshot from Photos to analyze
                something in another app.
              </Text>
            </ScrollView>

            <View style={[styles.footer, { borderColor: theme.borderSubtle }]}>
              <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
                Appearance
              </Text>
              <View style={[styles.themeSwitch, { backgroundColor: theme.surface }]}>
                {themeModes.map((mode) => (
                  <Pressable
                    key={mode.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Use ${mode.id} theme`}
                    accessibilityState={{ selected: themeId === mode.id }}
                    onPress={() => void selectThemeMode(mode.id)}
                    style={[
                      styles.themeOption,
                      themeId === mode.id
                        ? { backgroundColor: theme.surfaceElevated }
                        : null,
                    ]}>
                    <Ionicons
                      name={mode.icon}
                      size={15}
                      color={themeId === mode.id ? theme.textPrimary : theme.textSecondary}
                    />
                    <Text
                      style={[
                        styles.themeOptionLabel,
                        { color: themeId === mode.id ? theme.textPrimary : theme.textSecondary },
                      ]}>
                      {mode.id[0].toUpperCase() + mode.id.slice(1)}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={[styles.accountCard, { backgroundColor: theme.surfaceElevated }]}>
                {avatarUri(session) ? (
                  <Image source={{ uri: avatarUri(session) }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, { backgroundColor: theme.surface }]}>
                    <Ionicons
                      name={session ? 'person-outline' : 'person-add-outline'}
                      size={19}
                      color={theme.textSecondary}
                    />
                  </View>
                )}
                <View style={styles.accountCopy}>
                  <Text numberOfLines={1} style={[styles.accountName, { color: theme.textPrimary }]}>
                    {userLabel(session)}
                  </Text>
                  <Text style={[styles.accountDetail, { color: theme.textSecondary }]}>
                    {session ? 'Account & sync' : 'Sign in is optional'}
                  </Text>
                </View>
                {env.supabaseConfigured ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={session ? 'Sign out of Utipal' : 'Sign in with Google'}
                    disabled={actionLoading}
                    onPress={() => void runAuthAction()}
                    style={styles.authButton}>
                    {actionLoading ? (
                      <ActivityIndicator size="small" color={theme.textSecondary} />
                    ) : (
                      <Ionicons
                        name={session ? 'log-out-outline' : 'logo-google'}
                        size={18}
                        color={theme.textPrimary}
                      />
                    )}
                  </Pressable>
                ) : null}
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  onClose();
                  router.push({ pathname: '/onboarding', params: { from: 'settings' } });
                }}
                style={[styles.onboardingButton, { borderColor: theme.borderSubtle }]}>
                <Ionicons name="sparkles-outline" size={15} color={theme.textSecondary} />
                <Text style={[styles.onboardingLabel, { color: theme.textSecondary }]}>
                  View Onboarding
                </Text>
              </Pressable>
              {error ? (
                <Text accessibilityRole="alert" style={[styles.error, { color: theme.warning }]}>
                  {error}
                </Text>
              ) : null}
            </View>
          </Animated.View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: tokens.colors.effects.backdrop,
  },
  shell: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
  },
  panel: {
    flex: 1,
    borderRightWidth: tokens.spacing.hairline,
    paddingHorizontal: tokens.spacing.screen,
  },
  header: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: tokens.spacing.md,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
  },
  brand: {
    fontFamily: tokens.typography.fontFamily.displayMedium,
    fontSize: tokens.typography.size.title,
    letterSpacing: tokens.typography.letterSpacing.tight,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: tokens.radius.pill,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: tokens.spacing.md,
    gap: tokens.spacing.xs,
  },
  newChatButton: {
    minHeight: 48,
    borderRadius: tokens.radius.pill,
    borderCurve: 'continuous',
    borderWidth: tokens.spacing.hairline,
    marginBottom: tokens.spacing.md,
  },
  quickLink: {
    minHeight: 46,
    borderWidth: tokens.spacing.hairline,
    borderRadius: tokens.radius.pill,
    borderCurve: 'continuous',
    marginBottom: tokens.spacing.sm,
  },
  quickLinkInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: tokens.spacing.md,
    gap: tokens.spacing.sm,
  },
  newChatInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: tokens.spacing.md,
    gap: tokens.spacing.sm,
  },
  newChatLabel: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.body,
  },
  sectionHeader: {
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: tokens.spacing.xs,
  },
  sectionTitle: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.caption,
  },
  historyRow: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: tokens.radius.pill,
    borderWidth: tokens.spacing.hairline,
  },
  historySelect: {
    flex: 1,
    minWidth: 0,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    paddingHorizontal: tokens.spacing.sm,
    borderRadius: tokens.radius.pill,
  },
  historyTitle: {
    flex: 1,
    fontFamily: tokens.typography.fontFamily.body,
    fontSize: tokens.typography.size.small,
  },
  deleteButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteConfirm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    paddingHorizontal: tokens.spacing.xs,
  },
  confirmLabel: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.caption,
  },
  emptyHistory: {
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: tokens.spacing.sm,
    fontFamily: tokens.typography.fontFamily.body,
    fontSize: tokens.typography.size.small,
  },
  listToggle: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: tokens.spacing.xs,
    paddingHorizontal: tokens.spacing.sm,
    borderRadius: tokens.radius.pill,
  },
  listToggleText: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.caption,
  },
  toolsGrid: {
    gap: tokens.spacing.xs,
  },
  toolButton: {
    minHeight: 39,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: tokens.spacing.hairline,
    borderRadius: tokens.radius.pill,
    borderCurve: 'continuous',
    paddingHorizontal: tokens.spacing.sm,
    gap: tokens.spacing.sm,
  },
  onboardingButton: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacing.xs,
    borderWidth: tokens.spacing.hairline,
    borderRadius: tokens.radius.pill,
  },
  onboardingLabel: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.caption,
  },
  toolIcon: {
    width: 25,
    textAlign: 'center',
  },
  toolTitle: {
    flex: 1,
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.small,
  },
  toolHint: {
    paddingHorizontal: tokens.spacing.xs,
    paddingTop: tokens.spacing.xs,
    fontFamily: tokens.typography.fontFamily.body,
    fontSize: tokens.typography.size.caption,
    lineHeight: 16,
  },
  footer: {
    gap: tokens.spacing.sm,
    paddingTop: tokens.spacing.md,
    borderTopWidth: tokens.spacing.hairline,
  },
  themeSwitch: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: tokens.radius.sm,
    padding: 3,
    gap: 2,
  },
  themeOption: {
    flex: 1,
    minWidth: 0,
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: tokens.radius.sm,
  },
  themeOptionLabel: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: 10,
  },
  accountCard: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: tokens.radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: tokens.spacing.sm,
    gap: tokens.spacing.sm,
  },
  avatar: {
    width: 35,
    height: 35,
    borderRadius: tokens.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    resizeMode: 'cover',
  },
  accountCopy: {
    flex: 1,
    minWidth: 0,
  },
  accountName: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.small,
  },
  accountDetail: {
    fontFamily: tokens.typography.fontFamily.body,
    fontSize: 10,
    marginTop: 2,
  },
  authButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: {
    fontFamily: tokens.typography.fontFamily.body,
    fontSize: tokens.typography.size.caption,
    lineHeight: 17,
  },
  disabled: {
    opacity: 0.5,
  },
});
