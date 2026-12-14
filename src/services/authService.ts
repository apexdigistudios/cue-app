import { GoogleSignin } from '@react-native-google-signin/google-signin';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';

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
    throw new CueServiceError(
      'configuration_missing',
      'Connect API Keys in .env to go live.',
    );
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

export async function signOut() {
  await signOutFromSupabase();
  await GoogleSignin.signOut();
}

export async function signInWithApple() {
  if (!env.supabaseConfigured) {
    throw new CueServiceError('configuration_missing', 'Connect Supabase to sign in.');
  }
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    rawNonce,
  );
  const credential = await AppleAuthentication.signInAsync({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
    ],
    nonce: hashedNonce,
  });
  if (!credential.identityToken) throw new Error('Apple Sign-In returned no identity token.');
  const { data, error } = await getSupabaseClient().auth.signInWithIdToken({
    provider: 'apple',
    token: credential.identityToken,
    nonce: rawNonce,
  });
  if (error) throw error;
  if (credential.fullName) {
    const formattedName = AppleAuthentication.formatFullName(credential.fullName).trim();
    if (formattedName) {
      const { error: profileError } = await getSupabaseClient().auth.updateUser({
        data: { full_name: formattedName },
      });
      if (profileError) throw profileError;
    }
  }
  return data.session;
}
