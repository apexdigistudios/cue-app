import { useCueTheme } from '@/theme/ThemeProvider';
import { cueIconAssets, type CuePackedIconName } from '@/components/cueIconAssets';
import {
  Circle,
  Path,
  Svg,
} from 'react-native-svg';

const aliases = {
  'new-chat': 'dev-icon-254',
  explore: 'dev-icon-14',
  camera: 'dev-icon-198',
  photo: 'dev-icon-249',
  book: 'dev-icon-202',
  video: 'dev-icon-139',
  'file-text': 'dev-icon-100',
  network: 'dev-icon-47',
  checklist: 'dev-icon-271',
  tools: 'dev-icon-14',
  'audio-bars': 'dev-icon-98',
  close: 'dev-icon-61',
} as const satisfies Record<string, CuePackedIconName>;

type IconAliasName = keyof typeof aliases;

type HandcraftedIconName =
  | 'cue-spark'
  | 'screen-scan'
  | 'rizz-chat'
  | 'orb-mode'
  | 'voice-wave'
  | 'plus'
  | 'check'
  | 'arrow-up'
  | 'chevron-left'
  | 'chevron-right'
  | 'clock';

export type CueCustomIconName = CuePackedIconName | IconAliasName | HandcraftedIconName;

type CueCustomIconProps = {
  name: CueCustomIconName;
  size?: number;
  color?: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
};

function isHandcraftedIcon(name: CueCustomIconName): name is HandcraftedIconName {
  switch (name) {
    case 'cue-spark':
    case 'screen-scan':
    case 'rizz-chat':
    case 'orb-mode':
    case 'voice-wave':
    case 'plus':
    case 'check':
    case 'arrow-up':
    case 'chevron-left':
    case 'chevron-right':
    case 'clock':
      return true;
    default:
      return false;
  }
}

function isIconAlias(name: CueCustomIconName): name is IconAliasName {
  return Object.prototype.hasOwnProperty.call(aliases, name);
}

function HandcraftedIcon({
  name,
  size,
  color,
  fill,
  stroke,
  strokeWidth,
}: Required<Pick<CueCustomIconProps, 'name' | 'size' | 'strokeWidth'>> &
  Pick<CueCustomIconProps, 'color' | 'fill' | 'stroke'>) {
  const { theme } = useCueTheme();
  const tint = color ?? theme.textPrimary;
  const lineColor = stroke ?? tint;

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill ?? 'none'}
      stroke={lineColor}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round">
      {name === 'cue-spark' ? (
        <>
          <Path d="m12 2 1.85 6.15L20 10l-6.15 1.85L12 18l-1.85-6.15L4 10l6.15-1.85L12 2Z" />
          <Path d="m19 15 .75 2.25L22 18l-2.25.75L19 21l-.75-2.25L16 18l2.25-.75L19 15Z" />
        </>
      ) : null}
      {name === 'screen-scan' ? (
        <>
          <Path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3" />
          <Path d="M7 12h10" />
        </>
      ) : null}
      {name === 'rizz-chat' ? (
        <>
          <Path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H7l-4 2v-5.5A7.5 7.5 0 0 1 10.5 8h2A7.5 7.5 0 0 1 20 15.5v-4Z" />
          <Path d="m16.5 3 .55 1.65L18.7 5.2l-1.65.55-.55 1.65-.55-1.65-1.65-.55 1.65-.55L16.5 3Z" />
        </>
      ) : null}
      {name === 'orb-mode' ? (
        <>
          <Circle cx="12" cy="12" r="8.5" />
          <Path d="M4.6 9h14.8M6.6 15h10.8M12 3.5v17" />
          <Circle cx="12" cy="12" r="2" fill={fill ?? 'none'} />
        </>
      ) : null}
      {name === 'voice-wave' ? (
        <Path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-8v6" />
      ) : null}
      {name === 'plus' ? <Path d="M12 5v14M5 12h14" /> : null}
      {name === 'check' ? <Path d="m5 12 4 4L19 6" /> : null}
      {name === 'arrow-up' ? <Path d="M12 19V5m-6 6 6-6 6 6" /> : null}
      {name === 'chevron-left' ? <Path d="m15 18-6-6 6-6" /> : null}
      {name === 'chevron-right' ? <Path d="m9 18 6-6-6-6" /> : null}
      {name === 'clock' ? (
        <>
          <Circle cx="12" cy="12" r="9" />
          <Path d="M12 7v5l3 2" />
        </>
      ) : null}
    </Svg>
  );
}

export function CueCustomIcon({
  name,
  size = 20,
  color,
  fill,
  stroke,
  strokeWidth = 1.75,
}: CueCustomIconProps) {
  const { theme } = useCueTheme();

  if (isHandcraftedIcon(name)) {
    return (
      <HandcraftedIcon
        name={name}
        size={size}
        color={color ?? theme.textPrimary}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }

  const assetName = isIconAlias(name) ? aliases[name] : name;
  const Icon = cueIconAssets[assetName];
  const tint = color ?? theme.textPrimary;

  return (
    <Icon
      width={size}
      height={size}
      color={tint}
      fill={fill ?? tint}
      stroke={stroke ?? tint}
      strokeWidth={strokeWidth}
    />
  );
}
