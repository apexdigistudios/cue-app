import { tokens } from '@/theme/tokens';

export const MOTION = {
  standardSpring: tokens.springs.standard,
  pressScale: tokens.springs.buttonPressScale,
  dragSpring: { damping: 17, stiffness: 190, mass: 0.8 },
  sheetSpring: { damping: 20, stiffness: 260, mass: 0.9 },
};

export const SCROLL_CONFIG = {
  autoScrollBottomThreshold: 80,
  composerMaxHeight: 144,
  codeBlockMaxHeight: 280,
  codeBlockScrollThreshold: 280,
};
