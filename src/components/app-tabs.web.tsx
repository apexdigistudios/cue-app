import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  TabTriggerSlotProps,
  TabListProps,
} from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useCueTheme } from '@/theme/ThemeProvider';
import { UtipalLogoMark } from '@/components/UtipalLogoMark';
import { typography } from '@/theme/typography';

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="home" href="/" asChild>
            <TabButton>Utipal</TabButton>
          </TabTrigger>
          <TabTrigger name="settings" href="/explore" asChild>
            <TabButton>Settings</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> & Pick<ComponentProps<typeof Pressable>, 'ref'>;

export function TabButton({ children, isFocused, ...props }: TabButtonProps) {
  const { theme } = useCueTheme();
  return (
    <Pressable {...props} style={styles.tabPressable}>
      <View
        style={[
          styles.tabButton,
          {
            backgroundColor: isFocused ? theme.surfaceElevated : theme.surface,
            borderColor: isFocused ? theme.textPrimary : theme.borderSubtle,
          },
        ]}>
        <Text style={[styles.tabText, { color: isFocused ? theme.textPrimary : theme.textSecondary }]}>
          {children}
        </Text>
      </View>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  const { theme } = useCueTheme();
  return (
    <View {...props} style={styles.tabListContainer}>
      <View
        style={[
          styles.innerContainer,
          { backgroundColor: theme.background, borderColor: theme.borderSubtle },
        ]}>
        <View style={styles.brandIdentity}>
          <UtipalLogoMark size={24} color={theme.textPrimary} />
          <Text style={[styles.brandText, { color: theme.textPrimary }]}>Utipal</Text>
        </View>
        {props.children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: 'absolute',
    width: '100%',
    padding: 14,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  innerContainer: {
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: 28,
    borderCurve: 'continuous',
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexGrow: 1,
    maxWidth: 430,
  },
  brandText: {
    fontFamily: typography.display,
    fontSize: 19,
  },
  brandIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginRight: 'auto',
    paddingHorizontal: 8,
  },
  tabPressable: {
    borderRadius: 22,
  },
  tabButton: {
    paddingVertical: 9,
    paddingHorizontal: 15,
    borderRadius: 22,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  tabText: {
    fontFamily: typography.bodyMedium,
    fontSize: 11,
  },
});
