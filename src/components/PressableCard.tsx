import { type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { tokens } from '@/theme/tokens';

type PressableCardProps = Omit<PressableProps, 'children' | 'style'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function PressableCard({ children, style, ...props }: PressableCardProps) {
  const scale = useSharedValue(1);

  const animateScale = (toValue: number) => {
    scale.value = withSpring(toValue, tokens.springs.standard);
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[animatedStyle, style]}>
      <Pressable
        {...props}
        style={styles.pressable}
        onPressIn={(event) => {
          animateScale(tokens.springs.buttonPressScale);
          props.onPressIn?.(event);
        }}
        onPressOut={(event) => {
          animateScale(1);
          props.onPressOut?.(event);
        }}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pressable: {
    flex: 1,
  },
});
