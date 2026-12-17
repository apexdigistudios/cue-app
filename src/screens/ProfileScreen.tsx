import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Session } from '@supabase/supabase-js';

import { ServiceStatusBanner } from '@/components/ServiceStatusBanner';
import { env } from '@/config/env';
import {
  continueAsGuest,
  getAuthSession,
  signInWithGoogle,
  signOut,
  watchAuthSession,
} from '@/services/authService';
import { getCueErrorMessage } from '@/services/serviceErrors';
import { registerDeviceForPushNotifications } from '@/services/pushService';
import { useCueTheme } from '@/theme/ThemeProvider';
import { typography } from '@/theme/typography';

export default function ProfileScreen() {
  const { theme } = useCueTheme();
  const [session, setSession] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!env.supabaseConfigured) return;
    let active = true;
    getAuthSession()
      .then((current) => {
        if (active) setSession(current);
      })
      .catch((cause: unknown) => {
        if (active) setError(getCueErrorMessage(cause));
      });
    const unsubscribe = watchAuthSession((nextSession) => {
      if (active) setSession(nextSession);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const runAction = async (action: 'google' | 'guest' | 'signout' | 'notifications') => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (action === 'google') {
        const signedIn = await signInWithGoogle();
        if (signedIn !== false) setNotice('Google sign-in completed.');
      } else if (action === 'guest') {
        await continueAsGuest();
        setNotice('You are continuing as a guest.');
      } else if (action === 'signout') {
        await signOut();
        setSession(null);
        setNotice('You have signed out.');
      } else {
        const result = await registerDeviceForPushNotifications();
        setNotice(
          !result.supported || !result.registered
            ? result.message
            : 'Push notifications are enabled on this device.',
        );
      }
    } catch (cause: unknown) {
      setError(getCueErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  const actionButton = (
    label: string,
    icon: React.ComponentProps<typeof Ionicons>['name'],
    onPress: () => void,
    secondary = false,
  ) => (
    <Pressable
      accessibilityRole="button"
      disabled={busy}
      onPress={onPress}
      style={[
        styles.actionButton,
        secondary
          ? { backgroundColor: theme.surface, borderColor: theme.borderSubtle, borderWidth: 1 }
          : { backgroundColor: theme.textPrimary },
        busy ? styles.disabled : null,
      ]}>
      <Ionicons
        name={icon}
        size={17}
        color={secondary ? theme.textPrimary : theme.background}
      />
      <Text style={[styles.actionText, { color: secondary ? theme.textPrimary : theme.background }]}>
        {label}
      </Text>
    </Pressable>
  );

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
          <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>Account & Settings</Text>
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View
            style={[
              styles.accountCard,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.borderSubtle },
            ]}>
            <View style={[styles.avatar, { backgroundColor: theme.surface }]}>
              <Ionicons
                name={session ? 'person-outline' : 'person-add-outline'}
                size={24}
                color={theme.textSecondary}
              />
            </View>
            <View style={styles.accountCopy}>
              <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                {session ? session.user.email ?? 'Guest account' : 'Your Utipal account'}
              </Text>
              <Text style={[styles.cardDescription, { color: theme.textSecondary }]}>
                {session
                  ? 'Your assistant history is linked to this account.'
                  : 'Sign in to sync your Utipal conversations across devices.'}
              </Text>
            </View>
          </View>

          {!session ? (
            <View style={styles.actions}>
              {actionButton('Sign in with Google', 'logo-google', () => {
                void runAction('google');
              })}
              {actionButton(
                'Continue as Guest',
                'person-outline',
                () => {
                  void runAction('guest');
                },
                true,
              )}
              <Text style={[styles.disclaimer, { color: theme.textSecondary }]}>
                Guest accounts require anonymous sign-in to be enabled in Supabase Auth.
              </Text>
            </View>
          ) : (
            <View style={styles.actions}>
              {Platform.OS === 'web' ? (
                <ServiceStatusBanner
                  tone="info"
                  message="Native push notifications are available in an Android or iOS development build."
                />
              ) : (
                actionButton('Enable push notifications', 'notifications-outline', () => {
                  void runAction('notifications');
                }, true)
              )}
              {actionButton('Sign out', 'log-out-outline', () => {
                void runAction('signout');
              }, true)}
            </View>
          )}

          {error ? <ServiceStatusBanner message={error} /> : null}
          {notice ? <ServiceStatusBanner tone="info" message={notice} /> : null}
          {!env.supabaseConfigured ? (
            <ServiceStatusBanner message="Connect API Keys in .env to go live." />
          ) : null}

          <View style={[styles.infoCard, { backgroundColor: theme.surface }]}>
            <Ionicons name="shield-checkmark-outline" size={18} color={theme.textSecondary} />
            <Text style={[styles.infoText, { color: theme.textSecondary }]}>
              AI provider secrets stay on the Supabase server. Cue only sends your request to its
              authenticated Edge Function.
            </Text>
          </View>
        </ScrollView>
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
  headerTitle: { fontFamily: typography.displayMedium, fontSize: 17 },
  content: { flexGrow: 1, paddingTop: 18, paddingBottom: 28, gap: 16 },
  accountCard: {
    borderWidth: 1,
    borderRadius: 22,
    borderCurve: 'continuous',
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountCopy: { flex: 1, gap: 4 },
  cardTitle: { fontFamily: typography.bodyBold, fontSize: 13 },
  cardDescription: { fontFamily: typography.body, fontSize: 14, lineHeight: 20 },
  actions: { gap: 10 },
  actionButton: {
    minHeight: 48,
    borderRadius: 16,
    borderCurve: 'continuous',
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  actionText: { fontFamily: typography.bodyBold, fontSize: 11 },
  disabled: { opacity: 0.6 },
  disclaimer: {
    fontFamily: typography.body,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: 10,
  },
  infoCard: {
    borderRadius: 16,
    borderCurve: 'continuous',
    padding: 13,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  infoText: { flex: 1, fontFamily: typography.body, fontSize: 13, lineHeight: 19 },
});
