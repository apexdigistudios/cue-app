import { NativeTabs } from 'expo-router/native-tabs';

import { useCueTheme } from '@/theme/ThemeProvider';

export default function AppTabs() {
  const { theme } = useCueTheme();

  return (
    <NativeTabs
      backgroundColor={theme.background}
      indicatorColor={theme.surfaceElevated}
      labelStyle={{ selected: { color: theme.textPrimary } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Utipal</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tabIcons/home.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="explore">
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tabIcons/explore.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
