import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { CueOrb } from '@/components/CueOrb';
import { useCueTheme } from '@/theme/ThemeProvider';
import { typography } from '@/theme/typography';

export function ThinkingStatus() {
  const { theme } = useCueTheme();
  const [phase, setPhase] = useState<'Thinking...' | 'Working...'>('Thinking...');
  const pulse = useSharedValue(0.58);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 720 }),
        withTiming(0.55, { duration: 720 }),
      ),
      -1,
      true,
    );
    const interval = setInterval(() => {
      setPhase((current) => (current === 'Thinking...' ? 'Working...' : 'Thinking...'));
    }, 1450);

    return () => {
      clearInterval(interval);
      cancelAnimation(pulse);
    };
  }, [pulse]);

  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <Animated.View
      entering={FadeInUp.springify().damping(20).stiffness(260)}
      style={styles.row}
      accessibilityLiveRegion="polite">
      <View pointerEvents="none" style={styles.orb}>
        <CueOrb mood="thinking" size={27} accessibilityLabel="Utipal is thinking" />
      </View>
      <Animated.Text style={[styles.label, { color: theme.accentPrimary }, pulseStyle]}>
        {phase}
      </Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 9,
    marginBottom: 10,
  },
  orb: {
    width: 28,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: typography.bodyMedium,
    fontSize: 12,
    letterSpacing: 0.1,
  },
});
