import { usePanGesture, GestureDetector } from 'react-native-gesture-handler';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { CueOrb } from '@/components/CueOrb';

type CueEdgeOrbProps = {
  enabled?: boolean;
  awake: boolean;
  mood?: 'idle' | 'curious' | 'hype' | 'rizz' | 'thinking';
  onPress: () => void;
};

const SIZE = 46;
const EDGE_INSET = 2;
const SPRING = { damping: 16, stiffness: 190, mass: 0.8 };

export function CueEdgeOrb({
  enabled = true,
  awake,
  mood = 'idle',
  onPress,
}: CueEdgeOrbProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const shellWidth = Math.min(width, 430);
  const shellLeft = (width - shellWidth) / 2;
  const x = useSharedValue(shellWidth - SIZE - EDGE_INSET);
  const y = useSharedValue(Math.max(insets.top + 20, height * 0.48));
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const scale = useSharedValue(1);
  const idleOpacity = useSharedValue(awake ? 1 : 0.38);
  const [animationReady, setAnimationReady] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setAnimationReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    idleOpacity.value = withSpring(awake ? 1 : 0.38, SPRING);
  }, [awake, idleOpacity]);

  const pan = usePanGesture({
    minDistance: 7,
    runOnJS: false,
    onActivate: () => {
      'worklet';
      startX.value = x.value;
      startY.value = y.value;
      scale.value = withSpring(0.94, SPRING);
    },
    onUpdate: (event) => {
      'worklet';
      x.value = Math.max(
        EDGE_INSET,
        Math.min(shellWidth - SIZE - EDGE_INSET, startX.value + event.translationX),
      );
      y.value = Math.max(
        insets.top + 10,
        Math.min(height - insets.bottom - SIZE - 12, startY.value + event.translationY),
      );
    },
    onDeactivate: () => {
      'worklet';
      const dockLeft = x.value + SIZE / 2 < shellWidth / 2;
      x.value = withSpring(
        dockLeft ? EDGE_INSET : shellWidth - SIZE - EDGE_INSET,
        SPRING,
      );
      y.value = withSpring(
        Math.max(insets.top + 10, Math.min(height - insets.bottom - SIZE - 12, y.value)),
        SPRING,
      );
      scale.value = withSpring(1, SPRING);
    },
  });

  const positionStyle = useAnimatedStyle(() => {
    if (!animationReady) {
      return {
        opacity: awake ? 1 : 0.38,
        transform: [
          { translateX: shellLeft + shellWidth - SIZE - EDGE_INSET },
          { translateY: Math.max(insets.top + 20, height * 0.48) },
          { scale: 1 },
        ],
      };
    }
    return {
      opacity: idleOpacity.value,
      transform: [
        {
          translateX:
            shellLeft +
            Math.max(EDGE_INSET, Math.min(shellWidth - SIZE - EDGE_INSET, x.value)),
        },
        {
          translateY: Math.min(
            y.value,
            Math.max(insets.top + 10, height - insets.bottom - SIZE - 12),
          ),
        },
        { scale: scale.value },
      ],
    };
  });

  if (!enabled) return null;

  return (
    <View pointerEvents="box-none" style={styles.overlay}>
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.orbPosition, positionStyle]}>
          <CueOrb
            mood={awake ? mood : 'fadedEdge'}
            size={SIZE}
            opacity={awake ? 1 : 0.38}
            onPress={onPress}
            accessibilityLabel={awake ? 'Utipal assistant is awake' : 'Wake Utipal from the screen edge'}
          />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = {
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 90,
  },
  orbPosition: {
    position: 'absolute' as const,
    left: 0,
    top: 0,
  },
};
