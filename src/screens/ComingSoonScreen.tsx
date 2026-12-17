import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FrostedIcon } from '@/components/FrostedIcon';
import { cueFeatures, type CueFeatureId } from '@/features';
import { useCueTheme } from '@/theme/ThemeProvider';
import { typography } from '@/theme/typography';

type ComingSoonScreenProps = {
  featureId: CueFeatureId;
};

export default function ComingSoonScreen({ featureId }: ComingSoonScreenProps) {
  const { theme } = useCueTheme();
  const [noted, setNoted] = useState(false);
  const feature = cueFeatures[featureId];

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.replace('/');
            }}
            style={[styles.backButton, { backgroundColor: theme.surfaceElevated }]}>
            <Ionicons name="chevron-back" size={21} color={theme.textPrimary} />
          </Pressable>
        </View>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          <View style={styles.content}>
            <View style={styles.iconStage}>
              <FrostedIcon emoji={feature.emoji} size={86} />
            </View>
            <Text style={[styles.eyebrow, { color: theme.accentPrimary }]}>ON CUE’S RADAR</Text>
            <Text style={[styles.title, { color: theme.textPrimary }]}>{feature.title}</Text>
            <Text style={[styles.description, { color: theme.textSecondary }]}>
              {feature.description}
            </Text>
            <View
              style={[
                styles.statusCard,
                { backgroundColor: theme.surfaceElevated, borderColor: theme.borderSubtle },
              ]}>
              <View style={[styles.statusIcon, { backgroundColor: theme.surface }]}>
                <Ionicons name="sparkles-outline" size={19} color={theme.accentPrimary} />
              </View>
              <Text style={[styles.statusText, { color: theme.textSecondary }]}>
                This feature isn’t available in the current preview yet.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setNoted(true)}
              style={[styles.notifyButton, { backgroundColor: theme.textPrimary }]}>
              <Text style={[styles.notifyText, { color: theme.background }]}>
                {noted ? 'Noted for this preview' : 'Notify Me'}
              </Text>
            </Pressable>
            <Text style={[styles.note, { color: theme.textSecondary }]}>
              Notifications aren’t connected here; this is just a preview preference.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={8}
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.replace('/');
              }}
              style={styles.backLink}>
              <Text style={[styles.backLinkText, { color: theme.textSecondary }]}>Back</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    paddingHorizontal: 22,
  },
  topBar: {
    minHeight: 54,
    justifyContent: 'center',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 28,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 32,
  },
  iconStage: {
    marginBottom: 23,
  },
  eyebrow: {
    fontFamily: typography.mono,
    fontSize: 8,
    letterSpacing: 0.9,
    marginBottom: 10,
  },
  title: {
    fontFamily: typography.display,
    fontSize: 27,
    lineHeight: 34,
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  description: {
    maxWidth: 390,
    fontFamily: typography.body,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 9,
  },
  statusCard: {
    width: '100%',
    minHeight: 66,
    borderWidth: 1,
    borderRadius: 18,
    borderCurve: 'continuous',
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginTop: 24,
  },
  statusIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: {
    flex: 1,
    fontFamily: typography.body,
    fontSize: 14,
    lineHeight: 20,
  },
  notifyButton: {
    width: '100%',
    overflow: 'hidden',
    borderRadius: 16,
    borderCurve: 'continuous',
    marginTop: 13,
    minHeight: 49,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  notifyText: {
    fontFamily: typography.bodyBold,
    fontSize: 15,
  },
  note: {
    maxWidth: 340,
    fontFamily: typography.body,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 8,
  },
  backLink: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    marginTop: 5,
  },
  backLinkText: {
    fontFamily: typography.bodyMedium,
    fontSize: 14,
  },
});
