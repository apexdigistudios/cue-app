import { GoogleSignin } from '@react-native-google-signin/google-signin';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { env } from '@/config/env';
import {
  continueAsGuest,
  getAuthSession,
  signInWithEmail,
  signOutFromSupabase,
  signUpWithEmail,
  watchAuthSession,
} from '@/services/authService.shared';
import { CueServiceError } from '@/services/serviceErrors';
import { getSupabaseClient } from '@/services/supabase';

export { continueAsGuest, getAuthSession, signInWithEmail, signUpWithEmail, watchAuthSession };

export async function signInWithGoogle(): Promise<boolean> {
  if (!env.supabaseConfigured || !env.googleSignInConfigured) {
    throw new CueServiceError('configuration_missing', 'Connect API Keys in .env to go live.');
  }
  GoogleSignin.configure({
    webClientId: env.firebaseWebClientId,
    offlineAccess: false,
  });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();
  if (response.type === 'cancelled') return false;
  const idToken = response.data.idToken;
  if (!idToken) throw new Error('Google Sign-In returned no identity token.');
  const { error } = await getSupabaseClient().auth.signInWithIdToken({
    provider: 'google',
    token: idToken,
  });
  if (error) throw error;
  return true;
}

export async function signInWithApple() {
  if (!env.supabaseConfigured) {
    throw new CueServiceError('configuration_missing', 'Connect Supabase to sign in.');
  }
  const redirectTo = Linking.createURL('auth/callback');
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'apple',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;
  if (!data.url) throw new Error('Could not start Apple sign-in.');

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return null;
  const callback = new URL(result.url);
  const authError = callback.searchParams.get('error_description');
  if (authError) throw new Error(authError);
  const code = callback.searchParams.get('code');
  if (code) {
    const { data: sessionData, error: exchangeError } =
      await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) throw exchangeError;
    return sessionData.session;
  }

  const hash = new URLSearchParams(callback.hash.replace(/^#/, ''));
  const accessToken = hash.get('access_token');
  const refreshToken = hash.get('refresh_token');
  if (!accessToken || !refreshToken) {
    throw new Error('Apple sign-in did not return a valid session.');
  }
  const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });
  if (sessionError) throw sessionError;
  return sessionData.session;
}

export async function signOut() {
  await signOutFromSupabase();
  await GoogleSignin.signOut();
}
