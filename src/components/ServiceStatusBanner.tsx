import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { useCueTheme } from '@/theme/ThemeProvider';
import { typography } from '@/theme/typography';

type ServiceStatusBannerProps = {
  message: string;
  tone?: 'error' | 'info';
};

export function ServiceStatusBanner({
  message,
  tone = 'error',
}: ServiceStatusBannerProps) {
  const { theme } = useCueTheme();
  const color = tone === 'error' ? theme.warning : theme.textSecondary;
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : 'status'}
      style={[
        styles.container,
        { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
      ]}>
      <Ionicons
        name={tone === 'error' ? 'alert-circle-outline' : 'information-circle-outline'}
        size={16}
        color={color}
      />
      <Text style={[styles.message, { color: theme.textSecondary }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  message: {
    flex: 1,
    fontFamily: typography.body,
    fontSize: 10,
    lineHeight: 15,
  },
});
