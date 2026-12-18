import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
} from 'react-native';
import Animated, { FadeInDown, FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { env } from '@/config/env';
import {
  getAuthSession,
  signInWithApple,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '@/services/authService';
import { getCueErrorMessage } from '@/services/serviceErrors';
import { ThemePicker } from '@/components/ThemePicker';
import { UtipalLogoMark, type UtipalMarkState } from '@/components/UtipalLogoMark';
import { useCueTheme } from '@/theme/ThemeProvider';
import { tokens } from '@/theme/tokens';
import { typography } from '@/theme/typography';

const slides = [
  { eyebrow: 'MEET YOUR SCREEN SIDEKICK', title: 'Hi! I’m Utipal.' },
  { eyebrow: 'A LITTLE CONTEXT GOES A LONG WAY', title: 'Utipal gets the moment.' },
  { eyebrow: 'RIGHT THERE, OUT OF THE WAY', title: 'Keep Utipal close.' },
];

const examples: {
  title: string;
  detail: string;
  sample: string;
  state: UtipalMarkState;
}[] = [
  {
    title: 'Chat & Rizz',
    detail: 'Find the right words and the right tone.',
    sample: '“Try: okay, now you have my attention 👀”',
    state: 'speaking',
  },
  {
    title: 'Videos & Scenes',
    detail: 'Ask about the frame, image, or moment.',
    sample: '“The soft light makes this scene feel like early morning.”',
    state: 'listening',
  },
  {
    title: 'Books & News',
    detail: 'Get the big idea without losing the nuance.',
    sample: '“Here’s the key point, in plain language.”',
    state: 'thinking',
  },
];

const hookMoods: UtipalMarkState[] = ['idle', 'listening', 'speaking', 'done', 'thinking'];
const hookCopy = [
  'Your screen-aware co-pilot, always ready when a thought needs a second brain.',
  'A new message? Utipal can help you find the words.',
  'A story, a scene, a tricky detail? Utipal can help make it click.',
  'Tap the edge pill and watch Utipal wake up.',
  'Nothing happens until you choose to ask.',
];

const onboardingSpaceBackground: ImageSourcePropType | null = null;

type OnboardingScreenProps = {
  onComplete?: () => void;
};

export default function OnboardingScreen({ onComplete }: OnboardingScreenProps) {
  const { auth, from } = useLocalSearchParams<{ auth?: string; from?: string }>();
  const {
    theme,
    themeId,
    selectTheme,
    edgeOrbEnabled,
    setEdgeOrbEnabled,
    completeOnboarding,
  } = useCueTheme();
  const reduceMotion = useReducedMotion();
  const [slide, setSlide] = useState(0);
  const [activeExample, setActiveExample] = useState(0);
  const [hookMood, setHookMood] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [welcomeVisible, setWelcomeVisible] = useState(true);
  const [emailFormVisible, setEmailFormVisible] = useState(false);
  const [emailMode, setEmailMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const openedFromSettings = from === 'settings';
  const backToHome = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  useEffect(() => {
    if (!env.supabaseConfigured || auth !== 'return') return;
    let active = true;
    void getAuthSession()
      .then(async (session) => {
        if (!active || !session) return;
        await completeOnboarding();
        onComplete?.();
      })
      .catch((cause: unknown) => {
        if (active) setError(getCueErrorMessage(cause));
      });
    return () => {
      active = false;
    };
  }, [auth, completeOnboarding, onComplete]);

  const next = () => {
    setError(null);
    setSlide((value) => Math.min(value + 1, slides.length - 1));
  };
  const previous = () => {
    setError(null);
    setSlide((value) => Math.max(value - 1, 0));
  };

  const finish = async () => {
    setBusy(true);
    setError(null);
    try {
      await completeOnboarding();
      onComplete?.();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save your settings.');
    } finally {
      setBusy(false);
    }
  };

  const runSocialSignIn = async (provider: 'google' | 'apple') => {
    setBusy(true);
    setError(null);
    try {
      const session =
        provider === 'google' ? await signInWithGoogle() : await signInWithApple();
      if (session) await finish();
    } catch (cause: unknown) {
      setError(getCueErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  const submitEmail = async () => {
    const normalizedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Your password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const session =
        emailMode === 'sign-in'
          ? await signInWithEmail(normalizedEmail, password)
          : await signUpWithEmail(normalizedEmail, password);
      if (session) {
        await finish();
      } else {
        setError('Check your email to confirm your account, then sign in.');
        setEmailMode('sign-in');
      }
    } catch (cause: unknown) {
      setError(getCueErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  const toggleEdgeOrb = (enabled: boolean) => {
    setError(null);
    void setEdgeOrbEnabled(enabled).catch((failure: unknown) => {
      setError(failure instanceof Error ? failure.message : 'Could not save Edge Orb settings.');
    });
  };

  if (welcomeVisible) {
    return (
      <CosmicWelcome
        theme={theme}
        onBack={openedFromSettings ? backToHome : undefined}
        busy={busy}
        error={error}
        emailFormVisible={emailFormVisible}
        emailMode={emailMode}
        email={email}
        password={password}
        supabaseConfigured={env.supabaseConfigured}
        onEmailChange={setEmail}
        onPasswordChange={setPassword}
        onGoogle={() => void runSocialSignIn('google')}
        onApple={() => void runSocialSignIn('apple')}
        onEmail={() => {
          setError(null);
          setEmailFormVisible(true);
        }}
        onCloseEmail={() => setEmailFormVisible(false)}
        onToggleEmailMode={() =>
          setEmailMode((mode) => (mode === 'sign-in' ? 'sign-up' : 'sign-in'))
        }
        onSubmitEmail={() => void submitEmail()}
        onGuest={() => void finish()}
        onPreview={() => {
          setError(null);
          setWelcomeVisible(false);
        }}
      />
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <View style={styles.screen}>
        <View style={styles.topBar}>
          {openedFromSettings ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={8}
              onPress={backToHome}
              style={[styles.backNavButton, { backgroundColor: theme.surfaceElevated }]}>
              <Ionicons name="chevron-back" size={20} color={theme.textPrimary} />
            </Pressable>
          ) : null}
          <View style={styles.brand}>
            <UtipalLogoMark size={28} color={theme.textPrimary} />
            <Text style={[styles.brandName, { color: theme.textPrimary }]}>Utipal</Text>
          </View>
          <Text style={[styles.counter, { color: theme.textSecondary }]}>
            0{slide + 1} / 0{slides.length}
          </Text>
        </View>

        <View style={styles.progressRow}>
          {slides.map((item, index) => (
            <View
              key={item.eyebrow}
              style={[
                styles.progress,
                { backgroundColor: index <= slide ? theme.textPrimary : theme.borderSubtle },
              ]}
            />
          ))}
        </View>

        <ScrollView
          key={slide}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          <View style={styles.content}>
            <Animated.Text
              entering={reduceMotion ? undefined : FadeInUp.duration(420)}
              style={[styles.eyebrow, { color: theme.accentPrimary }]}>
              {slides[slide].eyebrow}
            </Animated.Text>
            <Animated.Text
              entering={reduceMotion ? undefined : FadeInUp.delay(80).duration(520)}
              style={[styles.heading, { color: theme.textPrimary }]}>
              {slides[slide].title}
            </Animated.Text>

            {slide === 0 && (
              <View style={styles.hook}>
                <Animated.View
                  entering={reduceMotion ? undefined : FadeInDown.delay(130).springify()}
                  style={styles.mascotStage}>
                  <UtipalLogoMark
                    animated
                    state={hookMoods[hookMood]}
                    size={164}
                    onPress={() => setHookMood((value) => (value + 1) % hookMoods.length)}
                    accessibilityLabel="Tap to see Utipal react"
                  />
                </Animated.View>
                <Text style={[styles.hookHeadline, { color: theme.textPrimary }]}>
                  Your screen, with a second brain.
                </Text>
                <Text style={[styles.description, { color: theme.textSecondary }]}>
                  {hookCopy[hookMood]}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setHookMood((value) => (value + 1) % hookMoods.length)}
                  style={[styles.tapHint, { backgroundColor: theme.surfaceElevated }]}>
                  <View style={[styles.liveDot, { backgroundColor: theme.accentSecondary }]} />
                  <Text style={[styles.tapHintText, { color: theme.textSecondary }]}>
                    TAP UTI TO SAY HELLO
                  </Text>
                </Pressable>
              </View>
            )}

            {slide === 1 && (
              <View style={styles.examples}>
                <Text style={[styles.description, { color: theme.textSecondary }]}>
                  Messages, movies, books, and news. Utipal meets you where you are.
                </Text>
                <View style={styles.themePickerSection}>
                  <Text style={[styles.themePickerTitle, { color: theme.textPrimary }]}>
                    Choose your appearance
                  </Text>
                  <ThemePicker
                    selectedTheme={themeId}
                    compact
                    onSelect={(nextTheme) => {
                      void selectTheme(nextTheme).catch((failure: unknown) => {
                        setError(
                          failure instanceof Error
                            ? failure.message
                            : 'Could not save your appearance.',
                        );
                      });
                    }}
                  />
                </View>
                <View style={styles.exampleMascot}>
                  <UtipalLogoMark
                    animated
                    state={examples[activeExample].state}
                    size={132}
                    onPress={() => setActiveExample((value) => (value + 1) % examples.length)}
                    accessibilityLabel={`${examples[activeExample].title} example`}
                  />
                </View>
                <Animated.View
                  key={examples[activeExample].sample}
                  entering={reduceMotion ? undefined : FadeInUp.springify().damping(16)}
                  style={[
                    styles.sampleCard,
                    { backgroundColor: theme.surfaceElevated, borderColor: theme.borderSubtle },
                  ]}>
                  <Text style={[styles.sampleKicker, { color: theme.accentPrimary }]}>
                    UTIPAL FOR THIS MOMENT
                  </Text>
                  <Text style={[styles.sampleText, { color: theme.textPrimary }]}>
                    {examples[activeExample].sample}
                  </Text>
                </Animated.View>
                <View style={styles.exampleChoices}>
                  {examples.map((example, index) => {
                    const selected = index === activeExample;
                    return (
                      <Pressable
                        key={example.title}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => setActiveExample(index)}
                        style={[
                          styles.exampleChoice,
                          {
                            backgroundColor: selected ? theme.surfaceElevated : theme.surface,
                            borderColor: selected ? theme.accentPrimary : theme.borderSubtle,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.exampleChoiceText,
                            { color: selected ? theme.textPrimary : theme.textSecondary },
                          ]}>
                          {example.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={[styles.exampleDetail, { color: theme.textSecondary }]}>
                  {examples[activeExample].detail}
                </Text>
              </View>
            )}

            {slide === 2 && (
              <View style={styles.edgeSetup}>
                <Text style={[styles.description, { color: theme.textSecondary }]}>
                  A small glass pill can dock to the edge of your screen. Drag it to a comfortable
                  spot, then tap to open Utipal—without covering what you’re reading.
                </Text>
                <View
                  style={[
                    styles.edgePreview,
                    { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
                  ]}>
                  <View style={styles.previewCopy}>
                    <Text style={[styles.previewKicker, { color: theme.accentPrimary }]}>
                      A NOTE, LEFT OPEN
                    </Text>
                    <Text style={[styles.previewTitle, { color: theme.textPrimary }]}>
                      Keep your place.
                    </Text>
                    <Text style={[styles.previewLine, { backgroundColor: theme.borderSubtle }]} />
                    <Text style={[styles.previewLine, styles.previewLineShort, { backgroundColor: theme.borderSubtle }]} />
                    <Text style={[styles.previewLine, { backgroundColor: theme.borderSubtle }]} />
                  </View>
                  <View style={styles.previewMascot}>
                    <UtipalLogoMark
                      animated
                      state="idle"
                      size={70}
                      style={styles.mutedMark}
                    />
                  </View>
                </View>
                <View
                  style={[
                    styles.permissionCard,
                    { backgroundColor: theme.surfaceElevated, borderColor: theme.borderSubtle },
                  ]}>
                  <View style={styles.permissionCopy}>
                    <Text style={[styles.permissionTitle, { color: theme.textPrimary }]}>
                      Enable Edge Pill
                    </Text>
                    <Text style={[styles.permissionDescription, { color: theme.textSecondary }]}>
                      Preview preference only. Device permissions can be set up later.
                    </Text>
                  </View>
                  <Switch
                    value={edgeOrbEnabled}
                    onValueChange={toggleEdgeOrb}
                    trackColor={{ false: theme.borderSubtle, true: theme.textPrimary }}
                    thumbColor={theme.surfaceElevated}
                    accessibilityLabel="Enable Edge Pill"
                  />
                </View>
                <Text style={[styles.permissionNote, { color: theme.textSecondary }]}>
                  Screen context is never shared silently. You stay in control.
                </Text>
              </View>
            )}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          {error ? (
            <Text accessibilityRole="alert" style={[styles.error, { color: theme.warning }]}>
              {error}
            </Text>
          ) : null}
          <View style={styles.footerActions}>
            {slide === 0 ? (
              <Pressable disabled={busy} onPress={finish} style={styles.skipButton}>
                <Text style={[styles.skipText, { color: theme.textSecondary }]}>Skip</Text>
              </Pressable>
            ) : (
              <Pressable onPress={previous} style={styles.backButton}>
                <Text style={[styles.backText, { color: theme.textSecondary }]}>Back</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={slide === slides.length - 1 ? finish : next}
              style={styles.continueButton}>
              <View
                style={[
                  styles.continueInner,
                  { backgroundColor: theme.textPrimary },
                ]}>
                {busy ? (
                  <ActivityIndicator color={theme.background} />
                ) : (
                  <Text style={[styles.continueText, { color: theme.background }]}>
                    {slide === slides.length - 1 ? 'Launch Utipal' : 'Continue'}
                  </Text>
                )}
              </View>
            </Pressable>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

type CosmicWelcomeProps = {
  theme: ReturnType<typeof useCueTheme>['theme'];
  onBack?: () => void;
  busy: boolean;
  error: string | null;
  emailFormVisible: boolean;
  emailMode: 'sign-in' | 'sign-up';
  email: string;
  password: string;
  supabaseConfigured: boolean;
  onEmailChange: (email: string) => void;
  onPasswordChange: (password: string) => void;
  onGoogle: () => void;
  onApple: () => void;
  onEmail: () => void;
  onCloseEmail: () => void;
  onToggleEmailMode: () => void;
  onSubmitEmail: () => void;
  onGuest: () => void;
  onPreview: () => void;
};

const starPositions = [
  { left: '12%', top: '12%', size: 2 },
  { left: '81%', top: '10%', size: 2 },
  { left: '67%', top: '21%', size: 1.5 },
  { left: '22%', top: '30%', size: 1.5 },
  { left: '90%', top: '39%', size: 2 },
  { left: '8%', top: '49%', size: 1.5 },
  { left: '77%', top: '55%', size: 2 },
  { left: '28%', top: '67%', size: 1.5 },
  { left: '93%', top: '77%', size: 1.5 },
  { left: '14%', top: '84%', size: 2 },
];

function CosmicWelcome({
  theme,
  onBack,
  busy,
  error,
  emailFormVisible,
  emailMode,
  email,
  password,
  supabaseConfigured,
  onEmailChange,
  onPasswordChange,
  onGoogle,
  onApple,
  onEmail,
  onCloseEmail,
  onToggleEmailMode,
  onSubmitEmail,
  onGuest,
  onPreview,
}: CosmicWelcomeProps) {
  const { height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [cursorVisible, setCursorVisible] = useState(true);

  useEffect(() => {
    const timer = setInterval(() => setCursorVisible((visible) => !visible), 650);
    return () => clearInterval(timer);
  }, []);

  const actionButton = (
    label: string,
    icon: 'logo-google' | 'mail-outline',
    onPress: () => void,
  ) => (
    <Pressable
      accessibilityRole="button"
      disabled={busy || !supabaseConfigured}
      onPress={onPress}
      style={[
        styles.welcomeButton,
        { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
        busy || !supabaseConfigured ? styles.disabled : null,
      ]}>
      <Ionicons name={icon} size={19} color={theme.textPrimary} />
      {busy && label !== 'Continue with Email' ? (
        <ActivityIndicator size="small" color={theme.textPrimary} />
      ) : (
        <Text style={[styles.welcomeButtonText, { color: theme.textPrimary }]}>{label}</Text>
      )}
      <View style={styles.buttonEnd} />
    </Pressable>
  );

  return (
    <View style={[styles.welcomeRoot, { backgroundColor: theme.background }]}>
      {onboardingSpaceBackground ? (
        <ImageBackground
          pointerEvents="none"
          source={onboardingSpaceBackground}
          resizeMode="cover"
          style={StyleSheet.absoluteFill}>
          <LinearGradient
            pointerEvents="none"
            colors={tokens.colors.effects.onboardingReadabilityGradient}
            style={StyleSheet.absoluteFill}
          />
        </ImageBackground>
      ) : (
        <LinearGradient
          pointerEvents="none"
          colors={tokens.colors.effects.onboardingReadabilityGradient}
          style={StyleSheet.absoluteFill}
        />
      )}
      {starPositions.map((star, index) => (
        <View
          key={index}
          pointerEvents="none"
          style={[
            styles.star,
            {
              left: star.left,
              top: star.top,
              width: star.size,
              height: star.size,
              backgroundColor: tokens.colors.effects.cosmicStar,
              opacity: index % 3 === 0 ? 0.44 : 0.78,
            },
          ]}
        />
      ))}
      <SafeAreaView style={styles.welcomeSafeArea}>
        <ScrollView
          contentContainerStyle={styles.welcomeScrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.welcomeTop}>
            {onBack ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                hitSlop={8}
                onPress={onBack}
                style={[styles.welcomeBackButton, { backgroundColor: theme.surface }]}>
                <Ionicons name="chevron-back" size={20} color={theme.textPrimary} />
              </Pressable>
            ) : null}
            <Text style={[styles.welcomeEyebrow, { color: theme.textSecondary }]}>
              A LITTLE MORE CONTEXT. A LOT MORE CLARITY.
            </Text>
          </View>
          <View style={[styles.welcomeCenter, { minHeight: Math.max(180, height * 0.25) }]}>
            <UtipalLogoMark size={78} color={theme.textPrimary} />
            <Animated.Text
              entering={reduceMotion ? undefined : FadeInUp.duration(700)}
              style={[styles.welcomeWordmark, { color: theme.textPrimary }]}>
              Utipal
            </Animated.Text>
            <Text style={[styles.welcomeSubtitle, { color: theme.textSecondary }]}>
              Your on-screen utility pal
              <Text style={{ color: theme.accentPrimary, opacity: cursorVisible ? 1 : 0.2 }}>_</Text>
            </Text>
          </View>

          <View style={styles.welcomeActions}>
          {emailFormVisible ? (
            <View
              style={[
                styles.emailPanel,
                { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
              ]}>
              <View style={styles.emailHeading}>
                <Text style={[styles.emailTitle, { color: theme.textPrimary }]}>
                  {emailMode === 'sign-in' ? 'Welcome back' : 'Create your Utipal account'}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close email sign in"
                  onPress={onCloseEmail}>
                  <Ionicons name="close" size={20} color={theme.textSecondary} />
                </Pressable>
              </View>
              <TextInput
                accessibilityLabel="Email address"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                keyboardType="email-address"
                placeholder="Email address"
                placeholderTextColor={theme.textPlaceholder}
                value={email}
                onChangeText={onEmailChange}
                style={[
                  styles.emailInput,
                  { backgroundColor: theme.background, borderColor: theme.borderSubtle, color: theme.textPrimary },
                ]}
              />
              <TextInput
                accessibilityLabel="Password"
                autoCapitalize="none"
                autoComplete={emailMode === 'sign-up' ? 'new-password' : 'current-password'}
                placeholder="Password (8+ characters)"
                placeholderTextColor={theme.textPlaceholder}
                secureTextEntry
                value={password}
                onChangeText={onPasswordChange}
                onSubmitEditing={onSubmitEmail}
                returnKeyType="go"
                style={[
                  styles.emailInput,
                  { backgroundColor: theme.background, borderColor: theme.borderSubtle, color: theme.textPrimary },
                ]}
              />
              <Pressable
                accessibilityRole="button"
                disabled={busy || !supabaseConfigured}
                onPress={onSubmitEmail}
                style={[styles.emailSubmit, { backgroundColor: theme.textPrimary }]}>
                {busy ? (
                  <ActivityIndicator color={theme.background} />
                ) : (
                  <Text style={[styles.emailSubmitText, { color: theme.background }]}>
                    {emailMode === 'sign-in' ? 'Sign In' : 'Create Account'}
                  </Text>
                )}
              </Pressable>
              <Pressable accessibilityRole="button" onPress={onToggleEmailMode}>
                <Text style={[styles.emailModeLink, { color: theme.textSecondary }]}>
                  {emailMode === 'sign-in'
                    ? 'New to Utipal? Create an account'
                    : 'Already have an account? Sign in'}
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              {actionButton('Continue with Google', 'logo-google', onGoogle)}
              {actionButton('Continue with Email', 'mail-outline', onEmail)}
              <Pressable
                accessibilityRole="button"
                disabled={busy || !supabaseConfigured}
                onPress={onApple}
                style={[
                  styles.welcomeButton,
                  { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
                  busy || !supabaseConfigured ? styles.disabled : null,
                ]}>
                <Ionicons name="logo-apple" size={20} color={theme.textPrimary} />
                <Text style={[styles.welcomeButtonText, { color: theme.textPrimary }]}>
                  Continue with Apple
                </Text>
                <View style={styles.buttonEnd} />
              </Pressable>
            </>
          )}
          {error ? (
            <Text accessibilityRole="alert" style={[styles.welcomeError, { color: theme.warning }]}>
              {error}
            </Text>
          ) : null}
          {!supabaseConfigured ? (
            <Text style={[styles.welcomeHint, { color: theme.textSecondary }]}>
              Sign-in is unavailable until Supabase is configured. You can still try Utipal.
            </Text>
          ) : null}
          <Pressable accessibilityRole="button" disabled={busy} onPress={onGuest} style={styles.guestLink}>
            <Text style={[styles.guestText, { color: theme.textSecondary }]}>
              Try without an account
            </Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={onPreview} style={styles.previewLink}>
            <Text style={[styles.previewText, { color: theme.textSecondary }]}>
              Preview Utipal&apos;s walkthrough
            </Text>
          </Pressable>
          <Text style={[styles.legalText, { color: theme.textSecondary }]}>
            By continuing you agree to Utipal&apos;s Terms of Service and Privacy Policy.
          </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  screen: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    paddingHorizontal: 20,
  },
  topBar: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backNavButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radius.pill,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandName: {
    fontFamily: typography.display,
    fontSize: 20,
    letterSpacing: -0.8,
  },
  counter: {
    fontFamily: typography.mono,
    fontSize: 9,
    letterSpacing: 0.9,
  },
  progressRow: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 11,
  },
  progress: {
    height: 3,
    flex: 1,
    borderRadius: 2,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 16,
  },
  content: {
    flex: 1,
    paddingTop: 16,
  },
  eyebrow: {
    fontFamily: typography.mono,
    fontSize: 8,
    letterSpacing: 1,
    marginBottom: 9,
  },
  heading: {
    fontFamily: typography.display,
    fontSize: 32,
    lineHeight: 39,
    letterSpacing: -1.2,
    marginBottom: 10,
  },
  hook: {
    flex: 1,
    alignItems: 'center',
  },
  mascotStage: {
    marginTop: 3,
    marginBottom: 6,
  },
  hookHeadline: {
    fontFamily: typography.displayMedium,
    fontSize: 20,
    lineHeight: 27,
    letterSpacing: -0.4,
    textAlign: 'center',
    marginTop: 7,
  },
  description: {
    fontFamily: typography.body,
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 16,
  },
  tapHint: {
    minHeight: 39,
    width: '100%',
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  tapHintText: {
    fontFamily: typography.mono,
    fontSize: 8,
    letterSpacing: 0.5,
  },
  examples: {
    flex: 1,
  },
  themePickerSection: {
    gap: 5,
    marginBottom: 8,
  },
  themePickerTitle: {
    fontFamily: typography.bodyMedium,
    fontSize: 14,
  },
  exampleMascot: {
    alignSelf: 'center',
    marginTop: -4,
    marginBottom: 7,
  },
  sampleCard: {
    borderWidth: 1,
    borderRadius: 18,
    borderCurve: 'continuous',
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  sampleKicker: {
    fontFamily: typography.mono,
    fontSize: 7,
    letterSpacing: 0.8,
    marginBottom: 5,
  },
  sampleText: {
    fontFamily: typography.bodyMedium,
    fontSize: 15,
    lineHeight: 22,
  },
  exampleChoices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  exampleChoice: {
    minHeight: 34,
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  exampleChoiceText: {
    fontFamily: typography.bodyMedium,
    fontSize: 12,
  },
  exampleDetail: {
    fontFamily: typography.body,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 9,
  },
  edgeSetup: {
    flex: 1,
    gap: 10,
  },
  edgePreview: {
    minHeight: 172,
    borderRadius: 22,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 16,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  previewCopy: {
    width: '74%',
    gap: 10,
  },
  previewKicker: {
    fontFamily: typography.mono,
    fontSize: 7,
    letterSpacing: 0.7,
  },
  previewTitle: {
    fontFamily: typography.displayMedium,
    fontSize: 18,
  },
  previewLine: {
    height: 5,
    width: '94%',
    borderRadius: 3,
    opacity: 0.75,
  },
  previewLineShort: {
    width: '68%',
  },
  previewMascot: {
    position: 'absolute',
    right: -14,
    top: 45,
  },
  mutedMark: {
    opacity: 0.58,
  },
  permissionCard: {
    minHeight: 72,
    borderWidth: 1,
    borderRadius: 17,
    borderCurve: 'continuous',
    paddingHorizontal: 13,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  permissionCopy: {
    flex: 1,
  },
  permissionTitle: {
    fontFamily: typography.bodyMedium,
    fontSize: 11,
  },
  permissionDescription: {
    fontFamily: typography.body,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 3,
  },
  permissionNote: {
    fontFamily: typography.body,
    fontSize: 13,
    lineHeight: 18,
  },
  footer: {
    paddingTop: 10,
    paddingBottom: 8,
  },
  error: {
    fontFamily: typography.body,
    fontSize: 10,
    marginBottom: 6,
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  skipButton: {
    minWidth: 70,
    paddingVertical: 14,
  },
  backButton: {
    minWidth: 70,
    paddingVertical: 14,
  },
  skipText: {
    fontFamily: typography.bodyMedium,
    fontSize: 12,
  },
  backText: {
    fontFamily: typography.bodyMedium,
    fontSize: 12,
  },
  continueButton: {
    minWidth: 148,
    borderRadius: 16,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  continueInner: {
    minHeight: 49,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  continueText: {
    fontFamily: typography.bodyBold,
    fontSize: 15,
  },
  welcomeRoot: {
    flex: 1,
  },
  star: {
    position: 'absolute',
    borderRadius: tokens.radius.pill,
  },
  welcomeSafeArea: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    paddingHorizontal: tokens.spacing.screen,
  },
  welcomeScrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingBottom: tokens.spacing.lg,
  },
  welcomeTop: {
    position: 'relative',
    minHeight: 40,
    paddingTop: tokens.spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeBackButton: {
    position: 'absolute',
    left: 0,
    top: tokens.spacing.xl,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radius.pill,
  },
  welcomeEyebrow: {
    fontFamily: typography.mono,
    fontSize: 8,
    letterSpacing: 0.9,
    textAlign: 'center',
  },
  welcomeCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeWordmark: {
    fontFamily: typography.display,
    fontSize: 78,
    lineHeight: 88,
    letterSpacing: -5,
  },
  welcomeSubtitle: {
    fontFamily: typography.mono,
    fontSize: 13,
    letterSpacing: 0.1,
    marginTop: 4,
  },
  welcomeActions: {
    gap: 10,
    paddingBottom: 8,
  },
  welcomeButton: {
    minHeight: 52,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: tokens.radius.pill,
    borderCurve: 'continuous',
    paddingHorizontal: tokens.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  welcomeButtonText: {
    flex: 1,
    textAlign: 'center',
    fontFamily: typography.bodyMedium,
    fontSize: 14,
  },
  buttonEnd: {
    width: 20,
  },
  guestLink: {
    minHeight: 38,
    borderRadius: tokens.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  guestText: {
    fontFamily: typography.bodyMedium,
    fontSize: 13,
  },
  previewLink: {
    minHeight: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewText: {
    fontFamily: typography.body,
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  legalText: {
    fontFamily: typography.body,
    fontSize: 10,
    lineHeight: 15,
    textAlign: 'center',
    paddingHorizontal: 12,
    marginTop: 3,
  },
  welcomeError: {
    fontFamily: typography.body,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    paddingHorizontal: tokens.spacing.sm,
  },
  welcomeHint: {
    fontFamily: typography.body,
    fontSize: 11,
    lineHeight: 15,
    textAlign: 'center',
    paddingHorizontal: tokens.spacing.sm,
  },
  emailPanel: {
    gap: tokens.spacing.sm,
    padding: tokens.spacing.screen,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: tokens.radius.lg,
    borderCurve: 'continuous',
  },
  emailHeading: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emailTitle: {
    fontFamily: typography.displayMedium,
    fontSize: 17,
  },
  emailInput: {
    height: 46,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: tokens.radius.pill,
    paddingHorizontal: tokens.spacing.md,
    fontFamily: typography.body,
    fontSize: 14,
  },
  emailSubmit: {
    minHeight: 46,
    borderRadius: tokens.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emailSubmitText: {
    fontFamily: typography.bodyBold,
    fontSize: 14,
  },
  emailModeLink: {
    paddingVertical: tokens.spacing.xs,
    textAlign: 'center',
    fontFamily: typography.bodyMedium,
    fontSize: 12,
  },
  disabled: {
    opacity: 0.55,
  },
});
