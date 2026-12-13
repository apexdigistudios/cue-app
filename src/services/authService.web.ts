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

export async function signInWithGoogle() {
  if (!env.supabaseConfigured) {
    throw new CueServiceError(
      'configuration_missing',
      'Connect API Keys in .env to go live.',
    );
  }
  const { error } = await getSupabaseClient().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  if (error) throw error;
}

export async function signOut() {
  await signOutFromSupabase();
}
