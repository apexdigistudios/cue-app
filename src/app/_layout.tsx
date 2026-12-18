import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import type { Session } from '@supabase/supabase-js';

import { env } from '@/config/env';
import { getAuthSession, watchAuthSession } from '@/services/authService.shared';
import { registerDeviceForPushNotifications } from '@/services/pushService';
import { ChatHandoffProvider } from '@/state/ChatHandoffContext';
import { CueThemeProvider, useCueTheme } from '@/theme/ThemeProvider';
import { tokens } from '@/theme/tokens';
import { typography } from '@/theme/typography';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    SpaceGrotesk_600SemiBold: require('@expo-google-fonts/space-grotesk/600SemiBold/SpaceGrotesk_600SemiBold.ttf'),
    SpaceGrotesk_700Bold: require('@expo-google-fonts/space-grotesk/700Bold/SpaceGrotesk_700Bold.ttf'),
    PlusJakartaSans_400Regular: require('@expo-google-fonts/plus-jakarta-sans/400Regular/PlusJakartaSans_400Regular.ttf'),
    PlusJakartaSans_600SemiBold: require('@expo-google-fonts/plus-jakarta-sans/600SemiBold/PlusJakartaSans_600SemiBold.ttf'),
    PlusJakartaSans_700Bold: require('@expo-google-fonts/plus-jakarta-sans/700Bold/PlusJakartaSans_700Bold.ttf'),
    JetBrainsMono_400Regular: require('@expo-google-fonts/jetbrains-mono/400Regular/JetBrainsMono_400Regular.ttf'),
  });
  const [splashError, setSplashError] = useState<string | null>(null);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch((error: unknown) => {
        setSplashError(error instanceof Error ? error.message : 'Could not hide the splash screen.');
      });
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;
  if (fontError || splashError) {
    return (
      <View style={styles.errorScreen}>
        <Text style={styles.errorTitle}>Utipal could not finish loading.</Text>
        <Text style={styles.errorCopy}>{fontError?.message ?? splashError}</Text>
      </View>
    );
  }

  return (
    <CueThemeProvider>
      <ChatHandoffProvider>
        <GestureHandlerRootView style={styles.gestureRoot}>
          <CueApp />
        </GestureHandlerRootView>
      </ChatHandoffProvider>
    </CueThemeProvider>
  );
}

function CueApp() {
  const { theme, hydrated, storageError, retryStorage } = useCueTheme();

  if (storageError) {
    return (
      <View style={[styles.loadingScreen, { backgroundColor: theme.background }]}>
        <Text style={[styles.errorTitle, { color: theme.textPrimary }]}>
          Your preferences could not be loaded.
        </Text>
        <Text style={[styles.errorCopy, { color: theme.textSecondary }]}>{storageError}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={retryStorage}
          style={[styles.retryButton, { backgroundColor: theme.textPrimary }]}>
          <Text style={[styles.retryText, { color: theme.background }]}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  if (!hydrated) {
    return (
      <View style={[styles.loadingScreen, { backgroundColor: theme.background }]}>
        <ActivityIndicator color={theme.textSecondary} />
      </View>
    );
  }

  return (
    <>
      <PushRegistrationBridge />
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.background },
        }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="explore" />
        <Stack.Screen name="playground" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="chat-helper" />
        <Stack.Screen name="summarizer" />
        <Stack.Screen name="coming-soon" />
        <Stack.Screen
          name="profile"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
      </Stack>
    </>
  );
}

function PushRegistrationBridge() {
  useEffect(() => {
    if (!env.supabaseConfigured || (Platform.OS !== 'ios' && Platform.OS !== 'android')) return;

    let active = true;
    let registeredUserId: string | null = null;
    const handleSession = (session: Session | null) => {
      if (!session) {
        registeredUserId = null;
        return;
      }
      if (registeredUserId === session.user.id) return;
      registeredUserId = session.user.id;
      void registerDeviceForPushNotifications().catch((error: unknown) => {
        if (active) {
          registeredUserId = null;
          console.error('Could not register Utipal push notifications.', error);
        }
      });
    };

    const unsubscribe = watchAuthSession(handleSession);
    void getAuthSession()
      .then(handleSession)
      .catch((error: unknown) => {
        if (active) console.error('Could not check the Utipal push notification session.', error);
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return null;
}

const styles = StyleSheet.create({
  gestureRoot: {
    flex: 1,
  },
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 12,
  },
  errorScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    backgroundColor: tokens.colors.dark.canvas,
  },
  errorTitle: {
    fontFamily: typography.displayMedium,
    fontSize: 20,
    textAlign: 'center',
  },
  errorCopy: {
    fontFamily: typography.body,
    fontSize: 13,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 8,
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  retryText: {
    fontFamily: typography.bodyBold,
    fontSize: 13,
  },
});
