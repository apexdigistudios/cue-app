import { Platform } from 'react-native';

import { env } from '@/config/env';
import { CueServiceError } from '@/services/serviceErrors';
import { getSupabaseClient } from '@/services/supabase';

export type PushRegistrationResult =
  | { supported: false; message: string }
  | { supported: true; registered: false; message: string }
  | { supported: true; registered: true; token: string };

export async function registerDeviceForPushNotifications(): Promise<PushRegistrationResult> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    return {
      supported: false,
      message: 'Push notifications are available in an iOS or Android development build.',
    };
  }
  if (!env.supabaseConfigured) {
    throw new CueServiceError(
      'configuration_missing',
      'Connect API Keys in .env to go live.',
    );
  }

  const supabase = getSupabaseClient();
  const { data, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!data.session?.user) {
    throw new CueServiceError(
      'authentication_required',
      'Sign in or continue as guest before registering this device.',
    );
  }

  const Notifications = await import('expo-notifications');
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('cue-updates', {
      name: 'Utipal updates',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const existingPermission = await Notifications.getPermissionsAsync();
  const permission =
    existingPermission.status === 'granted'
      ? existingPermission
      : await Notifications.requestPermissionsAsync();
  if (permission.status !== 'granted') {
    return {
      supported: true,
      registered: false,
      message: 'Notification permission was not granted, so this device was not registered.',
    };
  }

  const deviceToken = await Notifications.getDevicePushTokenAsync();
  if (deviceToken.type === 'web' || typeof deviceToken.data !== 'string') {
    throw new Error('The native push provider returned an unsupported device token.');
  }

  const { error } = await supabase.from('device_tokens').upsert(
    {
      user_id: data.session.user.id,
      fcm_token: deviceToken.data,
      platform: Platform.OS,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'fcm_token' },
  );
  if (error) throw error;

  return { supported: true, registered: true, token: deviceToken.data };
}
