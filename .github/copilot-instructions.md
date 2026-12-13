# Cue workspace instructions

- Read the root `DESIGN.md` before creating or modifying any UI component.
- Use `src/theme/tokens.ts` for color, spacing, radius, typography, and motion
  values. Do not introduce raw hex colors in UI components; add a named token
  when a value is genuinely new.
- Keep Cue's interface SwiftUI-inspired and monochrome: OLED black by default,
  crisp white in light mode, continuous corners, hairline borders, and restrained
  elevation. Sapphire/sky blue is reserved for Cue's Orb and active AI states.
- Preserve the 430px centered web shell and full-width phone layout. Check narrow
  widths, scrollability, and clipped text/icons when changing screen geometry.
- Use React Native and Expo-compatible components; web-only effects need a
  platform guard and a native fallback.
- Never read Reanimated shared values during React render. Keep `.value` reads
  inside animated hooks/worklets or event callbacks.
- Preserve accessibility labels, keyboard behavior, and existing theme switching.
