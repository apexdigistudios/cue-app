# Utipal Design System

This file is the source of truth for Utipal's visual language. Before changing UI, use
the tokens in `src/theme/tokens.ts` and keep platform behavior consistent across
Expo Web, iOS, and Android.

## Surface palette

| Token | OLED dark (default) | Crisp light |
| --- | --- | --- |
| Canvas | `#000000` | `#FFFFFF` |
| Elevated sheet/card | `#161618` | `#F2F2F7` |
| Secondary pill | `#1C1C1E` | `#E5E5EA` |
| Pressed | `#2C2C2E` | `#D1D1D6` |
| Hairline border | `rgba(255,255,255,0.10)` | `rgba(0,0,0,0.09)` |
| Primary text | `#FFFFFF` | `#000000` |
| Secondary text | `#8E8E93` | `#6E6E73` |

Dark mode is the default. Keep surfaces monochrome and use contrast, spacing, and
type hierarchy instead of decorative color.

The appearance preference may be Dark, Light, or System. System follows the
device appearance; the in-app appearance control toggles directly between Dark
and Light for quick previewing.

## Utipal AI accents

These are reserved for Utipal's AI presence and active AI states; do not use them
for generic navigation, decoration, or inactive controls.

| Token | Value |
| --- | --- |
| Sapphire Core | `#3B82F6` |
| Sky Refraction | `#60A5FA` |
| Ice Highlight | `#93C5FD` |
| Soft AI Tint | `rgba(59,130,246,0.14)` |

## Geometry and motion

- Use continuous corners (`borderCurve: 'continuous'`) for cards, sheets, and
  controls.
- Corner radii: `sm: 10`, `md: 16`, `lg: 22`, `sheet: 28`, `pill: 9999`.
- Use the shared spring (`damping: 20`, `stiffness: 260`) and press scale `0.96`.
- Prefer hairline separators and restrained shadows over heavy outlines or glow.

## Typography

- Use the bundled Space Grotesk display face for brand and heading text.
- Use Plus Jakarta Sans for readable body and control text.
- Use JetBrains Mono sparingly for compact metadata.
- Keep headings tight, body text clear, and secondary labels visually quiet.

## Component rules

- Use the open-ended, interlocking hexagonal ribbons in `UtipalLogoMark` for
  Utipal brand slots and animated assistant states. Keep the center aperture
  open; do not add a star, face, or eye details.
- Keep the app mobile-first: full-bleed on phones and centered at `maxWidth: 430`
  on wider web viewports. No horizontal overflow or clipped content.
- Use `useWindowDimensions()` for width-dependent layouts; constrain text and
  allow scrollable content to reach its final row.
- Never read Reanimated `sharedValue.value` during React render. Read shared
  values only from animated hooks, worklets, or event callbacks.
- Prefer React Native primitives and Expo-compatible libraries. Isolate any
  web-only behavior and retain a native-safe fallback.
- Use accessible labels for icon-only controls and preserve visible press states.
