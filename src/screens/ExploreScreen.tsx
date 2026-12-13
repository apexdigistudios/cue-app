import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FrostedIcon } from '@/components/FrostedIcon';
import { CueCustomIcon } from '@/components/CueCustomIcon';
import { cueFeatures, type CueFeatureId } from '@/features';
import { useCueTheme } from '@/theme/ThemeProvider';
import { type ThemeId } from '@/theme/colors';
import { tokens } from '@/theme/tokens';

type Feature = {
  id: CueFeatureId;
};

const sections: { title: string; features: Feature[] }[] = [
  {
    title: 'Essential for Efficiency',
    features: [
      { id: 'screen-qa' },
      { id: 'chat-rizz' },
      { id: 'book-summary' },
      { id: 'message-writer' },
    ],
  },
  {
    title: 'Play with Media & Vision',
    features: [
      { id: 'video-scene' },
      { id: 'image-qa' },
      { id: 'style-edits' },
      { id: 'person-removal' },
      { id: 'text-to-image' },
    ],
  },
  {
    title: 'Life & Quick Tools',
    features: [
      { id: 'translation' },
      { id: 'song-id' },
      { id: 'reminders' },
      { id: 'quick-launcher' },
      { id: 'call' },
    ],
  },
];

export default function ExploreScreen() {
  const { theme, themeId, selectTheme } = useCueTheme();
  const [themeError, setThemeError] = useState<string | null>(null);

  const changeTheme = (next: ThemeId) => {
    setThemeError(null);
    void selectTheme(next).catch((error: unknown) => {
      setThemeError(error instanceof Error ? error.message : 'Could not save your theme.');
    });
  };

  const openFeature = (feature: Feature) => {
    if (feature.id === 'screen-qa' || feature.id === 'video-scene' || feature.id === 'image-qa') {
      router.push('/playground');
      return;
    }
    if (feature.id === 'chat-rizz') {
      router.push('/chat-helper');
      return;
    }
    if (feature.id === 'book-summary') {
      router.push('/summarizer');
      return;
    }
    router.push({ pathname: '/coming-soon', params: { feature: feature.id } });
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={[styles.backButton, { backgroundColor: theme.surface }]}>
            <CueCustomIcon name="chevron-left" size={21} color={theme.textPrimary} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>Explore</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          <LinearGradient
            colors={[
              theme.surface,
              theme.surfaceElevated,
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.hero, { borderColor: theme.borderSubtle }]}>
            <View style={styles.heroOrb}>
              <FrostedIcon name="cue-spark" size={48} iconSize={21} />
            </View>
            <Text style={[styles.heroEyebrow, { color: theme.textSecondary }]}>
              MORE WAYS TO MAKE IT CLICK
            </Text>
            <Text style={[styles.heroTitle, { color: theme.textPrimary }]}>
              Unlock Cue Power
            </Text>
            <Text style={[styles.heroDescription, { color: theme.textSecondary }]}>
              From screen awareness to instant replies, discover everything Cue can do.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/playground')}
              style={[styles.heroLink, { backgroundColor: theme.surfaceElevated }]}>
              <Text style={[styles.heroLinkText, { color: theme.textPrimary }]}>
                Try screen awareness
              </Text>
              <CueCustomIcon name="chevron-right" size={15} color={theme.textSecondary} />
            </Pressable>
          </LinearGradient>

          <View style={[styles.themeCard, { backgroundColor: theme.surfaceElevated, borderColor: theme.borderSubtle }]}>
            <View style={styles.themeCopy}>
              <Text style={[styles.themeTitle, { color: theme.textPrimary }]}>Appearance</Text>
              <Text style={[styles.themeDescription, { color: theme.textSecondary }]}>
                Choose OLED dark or crisp white.
              </Text>
            </View>
            <View style={styles.themeSwitch}>
              <Text style={[styles.themeMode, { color: theme.textSecondary }]}>
                {themeId === 'system' ? 'System' : theme.mode === 'dark' ? 'Dark' : 'Light'}
              </Text>
              <Switch
                value={theme.mode === 'dark'}
                onValueChange={(dark) => changeTheme(dark ? 'dark' : 'light')}
                trackColor={{ false: theme.surfacePressed, true: theme.textPrimary }}
                thumbColor={
                  theme.mode === 'dark'
                    ? tokens.colors.dark.primaryText
                    : tokens.colors.light.canvas
                }
                accessibilityLabel="Toggle dark or light appearance"
              />
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: themeId === 'system' }}
                onPress={() => changeTheme('system')}
                style={styles.systemThemeButton}>
                <Text
                  style={[
                    styles.systemThemeText,
                    { color: themeId === 'system' ? theme.accentPrimary : theme.textSecondary },
                  ]}>
                  Use system
                </Text>
              </Pressable>
            </View>
          </View>
          {themeError ? (
            <Text accessibilityRole="alert" style={[styles.error, { color: theme.warning }]}>
              {themeError}
            </Text>
          ) : null}

          {sections.map((section) => (
            <View key={section.title} style={styles.section}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                {section.title}
              </Text>
              <View style={styles.grid}>
                {section.features.map((feature) => {
                  const details = cueFeatures[feature.id];
                  return (
                    <Pressable
                      key={feature.id}
                      accessibilityRole="button"
                      onPress={() => openFeature(feature)}
                      style={[
                        styles.featureCard,
                        { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
                      ]}>
                      <FrostedIcon name={details.icon} size={40} iconSize={20} />
                      <Text
                        numberOfLines={2}
                        style={[styles.featureTitle, { color: theme.textPrimary }]}>
                        {details.title}
                      </Text>
                      <Text
                        numberOfLines={3}
                        style={[styles.featureDescription, { color: theme.textSecondary }]}>
                        {details.description}
                      </Text>
                      <View style={styles.cardArrow}>
                        <CueCustomIcon
                          name="chevron-right"
                          size={15}
                          color={theme.textSecondary}
                        />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}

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
    paddingHorizontal: tokens.spacing.screen,
  },
  header: {
    minHeight: 55,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 39,
    height: 39,
    borderRadius: tokens.radius.pill,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: tokens.typography.fontFamily.displayMedium,
    fontSize: tokens.typography.size.title,
  },
  headerSpacer: {
    width: 39,
  },
  scrollContent: {
    paddingTop: 10,
    paddingBottom: tokens.spacing.xxl + tokens.spacing.xs,
    gap: 18,
  },
  hero: {
    minHeight: 214,
    borderWidth: tokens.spacing.hairline,
    borderRadius: tokens.radius.sheet,
    borderCurve: 'continuous',
    padding: tokens.spacing.lg,
    overflow: 'hidden',
  },
  heroOrb: {
    position: 'absolute',
    right: 19,
    top: 20,
    transform: [{ rotate: '9deg' }],
  },
  heroEyebrow: {
    fontFamily: tokens.typography.fontFamily.mono,
    fontSize: 8,
    letterSpacing: 0.65,
    marginTop: 7,
  },
  heroTitle: {
    maxWidth: '75%',
    fontFamily: tokens.typography.fontFamily.display,
    fontSize: 25,
    letterSpacing: -0.8,
    marginTop: 8,
  },
  heroDescription: {
    maxWidth: 355,
    fontFamily: tokens.typography.fontFamily.body,
    fontSize: tokens.typography.size.small,
    lineHeight: 20,
    marginTop: 5,
  },
  heroLink: {
    minHeight: 37,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: tokens.radius.md,
    borderCurve: 'continuous',
    marginTop: 14,
  },
  heroLinkText: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.small,
  },
  themeCard: {
    minHeight: 66,
    borderWidth: tokens.spacing.hairline,
    borderRadius: tokens.radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  themeCopy: {
    flex: 1,
  },
  themeTitle: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.small,
  },
  themeDescription: {
    fontFamily: tokens.typography.fontFamily.body,
    fontSize: tokens.typography.size.caption,
    marginTop: 3,
  },
  themeSwitch: {
    alignItems: 'center',
  },
  themeMode: {
    fontFamily: tokens.typography.fontFamily.mono,
    fontSize: tokens.typography.size.caption,
    marginBottom: 1,
  },
  systemThemeButton: {
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  systemThemeText: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.caption,
  },
  error: {
    fontFamily: tokens.typography.fontFamily.body,
    fontSize: tokens.typography.size.caption,
    marginTop: -12,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontFamily: tokens.typography.fontFamily.displayMedium,
    fontSize: 15,
    letterSpacing: -0.3,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  featureCard: {
    flex: 1,
    flexBasis: '46%',
    minWidth: 0,
    minHeight: 135,
    borderWidth: tokens.spacing.hairline,
    borderRadius: tokens.radius.md,
    borderCurve: 'continuous',
    padding: 12,
    gap: 7,
  },
  featureTitle: {
    minWidth: 0,
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.small,
    lineHeight: 18,
  },
  featureDescription: {
    minWidth: 0,
    fontFamily: tokens.typography.fontFamily.body,
    fontSize: tokens.typography.size.caption,
    lineHeight: 17,
    marginTop: 4,
  },
  cardArrow: {
    position: 'absolute',
    top: 13,
    right: 12,
  },
});
