import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { CueCustomIcon, type CueCustomIconName } from '@/components/CueCustomIcon';
import { useCueTheme } from '@/theme/ThemeProvider';
import { tokens } from '@/theme/tokens';

type FrostedIconProps = {
  name: CueCustomIconName;
  size?: number;
  iconSize?: number;
  shape?: 'circle' | 'tile';
};

export function FrostedIcon({ name, size = 54, iconSize = 21, shape = 'tile' }: FrostedIconProps) {
  const { theme } = useCueTheme();
  const radius = shape === 'circle' ? size / 2 : size * 0.36;

  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: radius,
          borderCurve: 'continuous',
          borderColor: theme.borderSubtle,
          shadowColor: tokens.colors.dark.canvas,
        },
      ]}>
      <LinearGradient
        colors={
          theme.mode === 'light'
            ? [tokens.colors.effects.glassLightTop, tokens.colors.effects.glassLightBottom]
            : [tokens.colors.effects.glassDarkTop, tokens.colors.effects.glassDarkBottom]
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.glass,
          {
            borderRadius: radius,
            borderColor:
              theme.mode === 'light'
                ? tokens.colors.effects.glassBorderLight
                : tokens.colors.effects.glassBorderDark,
          },
        ]}>
        <View
          pointerEvents="none"
          style={[
            styles.highlight,
            {
              borderColor:
                theme.mode === 'light'
                  ? tokens.colors.effects.glassHighlightLight
                  : tokens.colors.effects.glassHighlightDark,
              borderRadius: shape === 'circle' ? size / 2 : size * 0.3,
            },
          ]}
        />
        <CueCustomIcon name={name} size={iconSize} color={theme.accentPrimary} />
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    overflow: 'hidden',
    borderWidth: tokens.spacing.hairline,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 4,
  },
  glass: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: tokens.spacing.hairline,
  },
  highlight: {
    position: 'absolute',
    left: 3,
    top: 3,
    right: 3,
    bottom: 3,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    opacity: 0.9,
  },
});
