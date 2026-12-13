import { AndroidImportance } from 'expo-notifications';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { env } from '@/config/env';
import { CueServiceError } from '@/services/serviceErrors';
import { getSupabaseClient } from '@/services/supabase';

export type NotificationRegistrationResult =
  | { supported: false; message: string }
  | { supported: true; token: string };

export async function registerDeviceForNotifications(): Promise<NotificationRegistrationResult> {
  if (Platform.OS === 'web') {
    return {
      supported: false,
      message: 'Push notifications are available in a native development build.',
    };
  }
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    return { supported: false, message: 'Push notifications are not supported on this platform.' };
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
      'Sign in or continue as guest before enabling notifications.',
    );
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('cue-updates', {
      name: 'Cue updates',
      importance: AndroidImportance.DEFAULT,
    });
  }

  const currentPermission = await Notifications.getPermissionsAsync();
  const permission =
    currentPermission.status === 'granted'
      ? currentPermission
      : await Notifications.requestPermissionsAsync();
  if (permission.status !== 'granted') {
    throw new CueServiceError(
      'permission_denied',
      'Notification permission was not granted.',
    );
  }

  const deviceToken = await Notifications.getDevicePushTokenAsync();
  if (deviceToken.type === 'web' || typeof deviceToken.data !== 'string') {
    throw new Error('The native push provider returned an unsupported device token.');
  }

  const { error } = await supabase.from('user_devices').upsert(
    {
      user_id: data.session.user.id,
      fcm_token: deviceToken.data,
      platform: deviceToken.type,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'fcm_token' },
  );
  if (error) throw error;

  return { supported: true, token: deviceToken.data };
}
