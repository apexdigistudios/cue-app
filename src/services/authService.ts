import { GoogleSignin } from '@react-native-google-signin/google-signin';

import { env } from '@/config/env';
import {
  continueAsGuest,
  getAuthSession,
  signOutFromSupabase,
  watchAuthSession,
} from '@/services/authService.shared';
import { CueServiceError } from '@/services/serviceErrors';
import { getSupabaseClient } from '@/services/supabase';

export { continueAsGuest, getAuthSession, watchAuthSession };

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
