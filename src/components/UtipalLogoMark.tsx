import { useEffect, useId } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import Animated, {
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useCueTheme } from '@/theme/ThemeProvider';
import { MOTION } from '@/theme/motion';
import { tokens } from '@/theme/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const OUTER_RIBBON = 'M56 10 74 20Q81 24 81 32V56Q81 64 74 68L54 80';
const MIDDLE_RIBBON = 'M54.1 22.8 66.3 29.6Q71.1 32.3 71.1 37.8V54.1Q71.1 58.5 66.3 62.2L52.7 70.4';
const INNER_RIBBON = 'M52.3 34.8 59.1 38.6Q61.8 40.3 61.8 43.2V52.3Q61.8 55.2 59.1 56.8L51.5 61.4';
const PULSE_PATH = 'M50 3 88 25V75L50 97 12 75V25Z';

export type UtipalMarkState =
  | 'idle'
  | 'listening'
  | 'capturing'
  | 'thinking'
  | 'speaking'
  | 'done';
export type UtipalMarkVariant = 'mono' | 'glass' | 'cobalt';

type UtipalLogoMarkProps = {
  size?: number;
  color?: string;
  variant?: UtipalMarkVariant;
  animated?: boolean;
  state?: UtipalMarkState;
  accessibilityLabel?: string;
  onPress?: PressableProps['onPress'];
  style?: StyleProp<ViewStyle>;
};

export function UtipalLogoMark({
  size = 28,
  color,
  variant = 'cobalt',
  animated = false,
  state = 'idle',
  accessibilityLabel = 'Utipal',
  onPress,
  style,
}: UtipalLogoMarkProps) {
  const { theme } = useCueTheme();
  const reduceMotion = useReducedMotion();
  const gradientId = useId().replace(/:/g, '');
  const scale = useSharedValue(1);
  const floatY = useSharedValue(0);
  const rotation = useSharedValue(0);
  const bloom = useSharedValue(1);
  const wave = useSharedValue(0);
  const ringPulse = useSharedValue(0);
  const staticColor = color ?? theme.textPrimary;
  const useGradient = !color && variant !== 'mono';
  const markOpacity = variant === 'glass' ? 0.88 : 1;
  const ringVisible = animated && (state === 'listening' || state === 'capturing');

  useEffect(() => {
    cancelAnimation(scale);
    cancelAnimation(floatY);
    cancelAnimation(rotation);
    cancelAnimation(bloom);
    cancelAnimation(wave);
    cancelAnimation(ringPulse);
    scale.value = 1;
    floatY.value = 0;
    rotation.value = 0;
    bloom.value = 1;
    wave.value = 0;
    ringPulse.value = 0;

    if (!animated || reduceMotion) return;

    if (state === 'idle') {
      scale.value = withRepeat(
        withSequence(withTiming(1.035, { duration: 1350 }), withTiming(1, { duration: 1350 })),
        -1,
        false,
      );
      floatY.value = withRepeat(
        withSequence(withTiming(-2, { duration: 1350 }), withTiming(0, { duration: 1350 })),
        -1,
        false,
      );
    } else if (state === 'listening' || state === 'capturing') {
      rotation.value = withRepeat(
        withSequence(withTiming(2, { duration: 850 }), withTiming(-2, { duration: 850 })),
        -1,
        true,
      );
      ringPulse.value = withRepeat(
        withSequence(withTiming(1, { duration: 900 }), withTiming(0, { duration: 900 })),
        -1,
        false,
      );
    } else if (state === 'thinking') {
      rotation.value = withRepeat(
        withSequence(withTiming(-2, { duration: 1100 }), withTiming(2, { duration: 1100 })),
        -1,
        true,
      );
      wave.value = withRepeat(withTiming(3, { duration: 1500 }), -1, false);
      bloom.value = withRepeat(
        withSequence(withTiming(0.82, { duration: 900 }), withTiming(1, { duration: 900 })),
        -1,
        false,
      );
    } else if (state === 'speaking' || state === 'done') {
      scale.value = withSequence(
        withSpring(1.08, MOTION.standardSpring),
        withSpring(1, MOTION.standardSpring),
      );
      bloom.value = withSequence(
        withTiming(1.18, { duration: 140 }),
        withTiming(1, { duration: 420 }),
      );
    }

    return () => {
      cancelAnimation(scale);
      cancelAnimation(floatY);
      cancelAnimation(rotation);
      cancelAnimation(bloom);
      cancelAnimation(wave);
      cancelAnimation(ringPulse);
    };
  }, [animated, bloom, floatY, reduceMotion, ringPulse, rotation, scale, state, wave]);

  const shellStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, bloom.value),
    transform: [
      { translateY: floatY.value },
      { scale: scale.value },
      { rotate: `${rotation.value}deg` },
    ],
  }));
  const pulseStyle = useAnimatedProps(() => ({ opacity: ringPulse.value * 0.48 }));
  const ribbonOneStyle = useAnimatedProps(() => ({
    opacity:
      animated && state === 'thinking'
        ? 0.48 + 0.52 * Math.max(0, 1 - Math.abs(wave.value - 0))
        : markOpacity,
  }));
  const ribbonTwoStyle = useAnimatedProps(() => ({
    opacity:
      animated && state === 'thinking'
        ? 0.48 + 0.52 * Math.max(0, 1 - Math.abs(wave.value - 1))
        : markOpacity,
  }));
  const ribbonThreeStyle = useAnimatedProps(() => ({
    opacity:
      animated && state === 'thinking'
        ? 0.48 + 0.52 * Math.max(0, 1 - Math.abs(wave.value - 2))
        : markOpacity,
  }));

  const mark = (
    <Animated.View style={[style, shellStyle]}>
      <Svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        accessibilityLabel={onPress ? undefined : accessibilityLabel}
        accessibilityRole={onPress ? undefined : 'image'}>
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={tokens.ai.iceHighlight} />
            <Stop offset="0.48" stopColor={tokens.ai.skyRefraction} />
            <Stop offset="1" stopColor={tokens.ai.indigoDepth} />
          </LinearGradient>
        </Defs>
        {ringVisible ? (
          <AnimatedPath
            d={PULSE_PATH}
            fill="none"
            stroke={useGradient ? `url(#${gradientId})` : staticColor}
            strokeWidth={1.5}
            animatedProps={pulseStyle}
          />
        ) : null}
        <AnimatedPath
          d={OUTER_RIBBON}
          fill="none"
          stroke={useGradient ? `url(#${gradientId})` : staticColor}
          strokeWidth={7}
          strokeLinecap="round"
          strokeLinejoin="round"
          animatedProps={ribbonOneStyle}
        />
        <AnimatedPath
          d={MIDDLE_RIBBON}
          transform="rotate(120 50 50)"
          fill="none"
          stroke={useGradient ? `url(#${gradientId})` : staticColor}
          strokeWidth={6}
          strokeLinecap="round"
          strokeLinejoin="round"
          animatedProps={ribbonTwoStyle}
        />
        <AnimatedPath
          d={INNER_RIBBON}
          transform="rotate(240 50 50)"
          fill="none"
          stroke={useGradient ? `url(#${gradientId})` : staticColor}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
          animatedProps={ribbonThreeStyle}
        />
      </Svg>
    </Animated.View>
  );

  if (!onPress) return mark;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={style}>
      {mark}
    </Pressable>
  );
}
