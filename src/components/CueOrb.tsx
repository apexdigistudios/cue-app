import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useCueTheme } from '@/theme/ThemeProvider';
import { tokens } from '@/theme/tokens';

export type CueOrbMood = 'idle' | 'curious' | 'hype' | 'rizz' | 'thinking' | 'fadedEdge';

type CueOrbProps = {
  mood?: CueOrbMood;
  size?: number;
  onPress?: () => void;
  interactive?: boolean;
  opacity?: number;
  accessibilityLabel?: string;
};

const SPRING = tokens.springs.standard;

export function CueOrb({
  mood = 'idle',
  size = 184,
  onPress,
  interactive = true,
  opacity = 1,
  accessibilityLabel = 'Utipal, your AI assistant',
}: CueOrbProps) {
  const { theme } = useCueTheme();
  const breathe = useSharedValue(1);
  const blink = useSharedValue(1);
  const rotation = useSharedValue(0);
  const gaze = useSharedValue(0);
  const tilt = useSharedValue(0);
  const pressScale = useSharedValue(1);
  const shimmer = useSharedValue(0.55);
  const [animationReady, setAnimationReady] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setAnimationReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    cancelAnimation(breathe);
    cancelAnimation(blink);
    cancelAnimation(rotation);
    cancelAnimation(gaze);
    cancelAnimation(tilt);
    cancelAnimation(shimmer);

    const lively = mood === 'hype' || mood === 'rizz';
    breathe.value = withRepeat(
      withTiming(mood === 'fadedEdge' ? 1.018 : lively ? 1.035 : 1.022, {
        duration: mood === 'thinking' ? 1450 : 2400,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true,
    );
    blink.value = withRepeat(
      withSequence(
        withDelay(3400, withTiming(0.08, { duration: 85 })),
        withTiming(1, { duration: 130 }),
        withDelay(130, withTiming(0.08, { duration: 75 })),
        withTiming(1, { duration: 130 }),
        withDelay(3251, withTiming(1, { duration: 1 })),
      ),
      -1,
      false,
    );
    rotation.value = withRepeat(
      withSequence(
        withDelay(
          1800,
          withTiming(360, { duration: 1600, easing: Easing.inOut(Easing.cubic) }),
        ),
        withTiming(0, { duration: 1 }),
        withDelay(3799, withTiming(0, { duration: 1 })),
      ),
      -1,
      false,
    );
    gaze.value = withSpring(mood === 'curious' ? -2.5 : mood === 'thinking' ? 1.5 : 0, SPRING);
    tilt.value = withSpring(mood === 'curious' ? -2 : mood === 'rizz' ? 2 : 0, SPRING);
    shimmer.value = withRepeat(
      withTiming(lively ? 0.8 : 0.65, {
        duration: 2100,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true,
    );

    return () => {
      cancelAnimation(breathe);
      cancelAnimation(blink);
      cancelAnimation(rotation);
      cancelAnimation(gaze);
      cancelAnimation(tilt);
      cancelAnimation(shimmer);
    };
  }, [mood, breathe, blink, rotation, gaze, tilt, shimmer]);

  const sphereStyle = useAnimatedStyle(() => {
    if (!animationReady) {
      return { opacity, transform: [{ perspective: 600 }, { rotateY: '0deg' }] };
    }
    return {
      opacity,
      transform: [
        { perspective: 600 },
        { rotateY: `${rotation.value}deg` },
        {
          rotateX: `${
            interpolate(rotation.value, [0, 90, 180, 270, 360], [0, 3, 0, -3, 0]) +
            tilt.value
          }deg`,
        },
        { rotateZ: `${tilt.value}deg` },
        { scale: pressScale.value * breathe.value },
      ],
    };
  });
  const eyesStyle = useAnimatedStyle(() => {
    if (!animationReady) return { opacity: 1, transform: [] };
    return {
      opacity: interpolate(
        rotation.value,
        [0, 60, 90, 180, 270, 300, 360],
        [1, 0.7, 0, 0, 0, 0.7, 1],
        Extrapolation.CLAMP,
      ),
      transform: [{ translateX: gaze.value }, { scaleY: blink.value }],
    };
  });
  const glossStyle = useAnimatedStyle(() => {
    if (!animationReady) return { opacity: 0.65 };
    return {
      opacity:
        0.38 +
        shimmer.value * 0.42 +
        interpolate(rotation.value, [0, 90, 180, 270, 360], [0, 0.12, 0.03, 0.12, 0]),
      transform: [
        {
          translateX: interpolate(
            rotation.value,
            [0, 90, 180, 270, 360],
            [0, size * 0.23, 0, -size * 0.23, 0],
          ),
        },
        {
          translateY: interpolate(
            rotation.value,
            [0, 90, 180, 270, 360],
            [0, -size * 0.05, 0, size * 0.05, 0],
          ),
        },
      ],
    };
  });
  const depthStyle = useAnimatedStyle(() => {
    if (!animationReady) return { opacity: 0 };
    return {
      opacity: interpolate(
        rotation.value,
        [0, 60, 90, 180, 270, 300, 360],
        [0, 0.12, 0.2, 0.14, 0.2, 0.12, 0],
        Extrapolation.CLAMP,
      ),
    };
  });
  const reflectionStyle = useAnimatedStyle(() => {
    if (!animationReady) return { transform: [{ rotate: '-28deg' }] };
    return {
      transform: [
        {
          translateX: interpolate(
            rotation.value,
            [0, 90, 180, 270, 360],
            [0, size * 0.12, size * 0.2, -size * 0.12, 0],
          ),
        },
        {
          scaleX: interpolate(
            rotation.value,
            [0, 90, 180, 270, 360],
            [1, 0.75, 0.65, 0.75, 1],
          ),
        },
        { rotate: '-28deg' },
      ],
    };
  });
  const sizeStyle = { width: size, height: size, borderRadius: size / 2 };
  const eyeWidth = Math.max(5, size * 0.052);
  const eyeHeight = Math.max(13, size * 0.15);

  const orbContent = (
      <Animated.View
        style={[
          styles.sphere,
          sizeStyle,
          {
            shadowColor: tokens.colors.effects.shadow,
            shadowOpacity: mood === 'fadedEdge' ? 0.08 : 0.2,
          },
          sphereStyle,
        ]}>
        <LinearGradient
          colors={[
            theme.orbCore,
            tokens.ai.sapphireCore,
            tokens.ai.skyRefraction,
            tokens.ai.orbMist,
          ]}
          locations={[0, 0.36, 0.74, 1]}
          start={{ x: 0.12, y: 0.05 }}
          end={{ x: 0.9, y: 0.96 }}
          style={[
            styles.glassBase,
            sizeStyle,
            {
              borderColor:
                theme.mode === 'dark'
                  ? tokens.colors.effects.orbHighlight
                  : tokens.colors.effects.orbOuterRimLight,
            },
          ]}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.reflection,
              { width: size * 0.66, height: size * 0.43 },
              reflectionStyle,
            ]}>
            <LinearGradient
              colors={[
                tokens.colors.effects.orbHighlight,
                tokens.colors.effects.orbMidReflection,
                tokens.colors.effects.transparentWhite,
              ]}
              locations={[0, 0.48, 1]}
              start={{ x: 0.08, y: 0 }}
              end={{ x: 0.96, y: 0.95 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.gloss,
              {
                width: size * 0.39,
                height: size * 0.19,
                top: size * 0.14,
                left: size * 0.17,
              },
              glossStyle,
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.depthTint,
              { borderRadius: size / 2, backgroundColor: theme.accentSecondary },
              depthStyle,
            ]}
          />
          <View
            pointerEvents="none"
            style={[
              styles.innerRim,
              {
                left: size * 0.085,
                right: size * 0.085,
                top: size * 0.075,
                bottom: size * 0.075,
                borderRadius: size / 2,
                borderColor:
                  theme.mode === 'dark'
                    ? tokens.colors.effects.orbInnerRim
                    : tokens.colors.effects.orbInnerRimLight,
              },
            ]}
          />
          <Animated.View style={[styles.face, eyesStyle]}>
            <View
              style={[
                styles.eye,
                {
                  width: eyeWidth,
                  height: eyeHeight,
                  backgroundColor: tokens.colors.dark.primaryText,
                  shadowColor: theme.accentSecondary,
                },
              ]}
            />
            <View
              style={[
                styles.eye,
                {
                  width: eyeWidth,
                  height: eyeHeight,
                  backgroundColor: tokens.colors.dark.primaryText,
                  shadowColor: theme.accentPrimary,
                },
              ]}
            />
          </Animated.View>
          <LinearGradient
            pointerEvents="none"
            colors={[
              tokens.colors.effects.transparentWhite,
              tokens.colors.effects.orbSoftReflection,
              tokens.colors.effects.orbLowerShade,
            ]}
            locations={[0, 0.56, 1]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={[styles.lowerRefraction, { borderRadius: size / 2 }]}
          />
        </LinearGradient>
      </Animated.View>
  );

  if (!interactive) {
    return (
      <View style={[styles.hitArea, { width: size, height: size }]}>
        {orbContent}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onPressIn={() => {
        pressScale.value = withSpring(tokens.springs.buttonPressScale, SPRING);
      }}
      onPressOut={() => {
        pressScale.value = withSpring(1, SPRING);
      }}
      style={[styles.hitArea, { width: size, height: size }]}>
      {orbContent}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hitArea: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  sphere: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 7,
    overflow: 'visible',
  },
  glassBase: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: tokens.colors.effects.orbHighlight,
    shadowColor: tokens.colors.dark.primaryText,
    shadowOffset: { width: -5, height: -6 },
    shadowOpacity: 0.34,
    shadowRadius: 8,
  },
  reflection: {
    position: 'absolute',
    top: '6%',
    left: '7%',
    borderRadius: 100,
    transform: [{ rotate: '-28deg' }],
    overflow: 'hidden',
  },
  depthTint: {
    ...StyleSheet.absoluteFill,
  },
  gloss: {
    position: 'absolute',
    borderRadius: 100,
    backgroundColor: tokens.colors.effects.orbGloss,
    transform: [{ rotate: '-28deg' }],
  },
  innerRim: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: tokens.colors.effects.orbInnerRim,
  },
  face: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 2,
  },
  eye: {
    borderRadius: 100,
    shadowOpacity: 0.55,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  lowerRefraction: {
    ...StyleSheet.absoluteFill,
  },
});
