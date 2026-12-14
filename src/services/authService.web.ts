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

export async function signInWithGoogle() {
  if (!env.supabaseConfigured) {
    throw new CueServiceError(
      'configuration_missing',
      'Connect API Keys in .env to go live.',
    );
  }
  const { error } = await getSupabaseClient().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/onboarding?auth=return` },
  });
  if (error) throw error;
}

export async function signOut() {
  await signOutFromSupabase();
}

export async function signInWithApple() {
  if (!env.supabaseConfigured) {
    throw new CueServiceError('configuration_missing', 'Connect Supabase to sign in.');
  }
  const { error } = await getSupabaseClient().auth.signInWithOAuth({
    provider: 'apple',
    options: { redirectTo: `${window.location.origin}/onboarding?auth=return` },
  });
  if (error) throw error;
}
