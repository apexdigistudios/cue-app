import type { Session } from '@supabase/supabase-js';

import { getSupabaseClient } from '@/services/supabase';

export async function getAuthSession() {
  const { data, error } = await getSupabaseClient().auth.getSession();
  if (error) throw error;
  return data.session;
}

export function watchAuthSession(onChange: (session: Session | null) => void) {
  const { data } = getSupabaseClient().auth.onAuthStateChange((_event, session) => {
    onChange(session);
  });
  return () => data.subscription.unsubscribe();
}

export async function continueAsGuest() {
  const { data, error } = await getSupabaseClient().auth.signInAnonymously();
  if (error) throw error;
  if (!data.session) throw new Error('Guest sign-in did not create an account session.');
  return data.session;
}

export async function signInWithEmail(email: string, password: string) {
  const { data, error } = await getSupabaseClient().auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw error;
  return data.session;
}

export async function signUpWithEmail(email: string, password: string) {
  const { data, error } = await getSupabaseClient().auth.signUp({
    email: email.trim(),
    password,
  });
  if (error) throw error;
  return data.session;
}

export async function signOutFromSupabase() {
  const { error } = await getSupabaseClient().auth.signOut();
  if (error) throw error;
}
