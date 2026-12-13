import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';

import {
  themes,
  themeIds,
  type CuePalette,
  type ResolvedThemeId,
  type ThemeId,
} from '@/theme/colors';

const THEME_STORAGE_KEY = '@cue/theme';
const ONBOARDING_STORAGE_KEY = '@cue/onboarding-complete';
const EDGE_ORB_STORAGE_KEY = '@cue/edge-orb-enabled';

type ThemeContextValue = {
  themeId: ThemeId;
  theme: CuePalette;
  isDark: boolean;
  hydrated: boolean;
  onboardingComplete: boolean;
  edgeOrbEnabled: boolean;
  storageError: string | null;
  selectTheme: (themeId: ThemeId) => Promise<void>;
  toggleTheme: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
  replayOnboarding: () => Promise<void>;
  setEdgeOrbEnabled: (enabled: boolean) => Promise<void>;
  retryStorage: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Unknown storage error';
}

export function CueThemeProvider({ children }: { children: ReactNode }) {
  const systemColorScheme = useColorScheme();
  const [themeId, setThemeId] = useState<ThemeId>('dark');
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  const [edgeOrbEnabled, setEdgeOrbEnabledState] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    let active = true;
    AsyncStorage.multiGet([
      THEME_STORAGE_KEY,
      ONBOARDING_STORAGE_KEY,
      EDGE_ORB_STORAGE_KEY,
    ])
      .then((entries) => {
        if (!active) return;
        const savedTheme = entries[0][1];
        const savedOnboarding = entries[1][1];
        const savedEdgeOrb = entries[2][1];
        if (savedTheme && themeIds.some((id) => id === savedTheme)) {
          setThemeId(savedTheme as ThemeId);
        }
        setOnboardingComplete(savedOnboarding === 'true');
        setEdgeOrbEnabledState(savedEdgeOrb !== 'false');
        setHydrated(true);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setStorageError(`Could not load your saved preferences: ${errorMessage(error)}`);
      });

    return () => {
      active = false;
    };
  }, [retryToken]);

  const selectTheme = useCallback(async (nextThemeId: ThemeId) => {
    setThemeId(nextThemeId);
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, nextThemeId);
    } catch (error) {
      throw new Error(`Could not save your theme: ${errorMessage(error)}`);
    }
  }, []);

  const resolvedThemeId: ResolvedThemeId =
    themeId === 'system'
      ? systemColorScheme === 'light'
        ? 'light'
        : 'dark'
      : themeId;
  const theme = themes[resolvedThemeId];
  const toggleTheme = useCallback(
    () => selectTheme(theme.mode === 'dark' ? 'light' : 'dark'),
    [selectTheme, theme.mode],
  );

  const completeOnboarding = useCallback(async () => {
    try {
      await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
      setOnboardingComplete(true);
    } catch (error) {
      throw new Error(`Could not save onboarding progress: ${errorMessage(error)}`);
    }
  }, []);

  const replayOnboarding = useCallback(async () => {
    try {
      await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, 'false');
      setOnboardingComplete(false);
    } catch (error) {
      throw new Error(`Could not update onboarding settings: ${errorMessage(error)}`);
    }
  }, []);

  const setEdgeOrbEnabled = useCallback(async (enabled: boolean) => {
    try {
      await AsyncStorage.setItem(EDGE_ORB_STORAGE_KEY, String(enabled));
      setEdgeOrbEnabledState(enabled);
    } catch (error) {
      throw new Error(`Could not save bubble settings: ${errorMessage(error)}`);
    }
  }, []);

  const retryStorage = useCallback(() => {
    setHydrated(false);
    setStorageError(null);
    setRetryToken((value) => value + 1);
  }, []);
  const value = useMemo(
    () => ({
      themeId,
      theme,
      isDark: theme.mode === 'dark',
      hydrated,
      onboardingComplete,
      edgeOrbEnabled,
      storageError,
      selectTheme,
      toggleTheme,
      completeOnboarding,
      replayOnboarding,
      setEdgeOrbEnabled,
      retryStorage,
    }),
    [
      themeId,
      theme,
      hydrated,
      onboardingComplete,
      edgeOrbEnabled,
      storageError,
      selectTheme,
      toggleTheme,
      completeOnboarding,
      replayOnboarding,
      setEdgeOrbEnabled,
      retryStorage,
    ],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useCueTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useCueTheme must be used inside CueThemeProvider');
  }
  return context;
}
