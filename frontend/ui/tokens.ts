// Atlassian Design System tokens. `view.theme.enable()` (index.tsx) injects
// the CSS variables, so the app follows the user's light/dark theme like the
// rest of Jira. Fallbacks are the light-theme values.

const v = (name: string, fallback: string) => `var(--ds-${name}, ${fallback})`;

export const t = {
  // Surfaces
  surface: v('surface', '#FFFFFF'),
  surfaceSunken: v('surface-sunken', '#F7F8F9'),
  surfaceRaised: v('surface-raised', '#FFFFFF'),
  surfaceOverlay: v('surface-overlay', '#FFFFFF'),
  shadowRaised: v('shadow-raised', '0px 1px 1px #091E4240, 0px 0px 1px #091E424F'),
  shadowOverlay: v('shadow-overlay', '0px 8px 12px #091E4226, 0px 0px 1px #091E424F'),

  // Text
  text: v('text', '#172B4D'),
  textSubtle: v('text-subtle', '#44546F'),
  textSubtlest: v('text-subtlest', '#626F86'),
  textInverse: v('text-inverse', '#FFFFFF'),
  textDisabled: v('text-disabled', '#091E424F'),
  link: v('link', '#0C66E4'),

  // Borders
  border: v('border', '#091E4224'),
  borderBold: v('border-bold', '#758195'),
  borderFocused: v('border-focused', '#388BFF'),
  borderInput: v('border-input', '#8590A2'),

  // Neutral backgrounds (buttons, chips)
  neutral: v('background-neutral', '#091E420F'),
  neutralHovered: v('background-neutral-hovered', '#091E4224'),
  neutralSubtleHovered: v('background-neutral-subtle-hovered', '#091E420F'),
  selected: v('background-selected', '#E9F2FF'),
  textSelected: v('text-selected', '#0C66E4'),

  // Brand
  brandBold: v('background-brand-bold', '#0C66E4'),
  brandBoldHovered: v('background-brand-bold-hovered', '#0055CC'),
  textBrand: v('text-brand', '#0C66E4'),

  // Status: subtle background, text, border, bold background
  success: { bg: v('background-success', '#DCFFF1'), text: v('text-success', '#216E4E'), border: v('border-success', '#22A06B'), bold: v('background-success-bold', '#1F845A') },
  warning: { bg: v('background-warning', '#FFF7D6'), text: v('text-warning', '#A54800'), border: v('border-warning', '#E56910'), bold: v('background-warning-bold', '#F5CD47') },
  danger: { bg: v('background-danger', '#FFECEB'), text: v('text-danger', '#AE2E24'), border: v('border-danger', '#E2483D'), bold: v('background-danger-bold', '#C9372C') },
  info: { bg: v('background-information', '#E9F2FF'), text: v('text-information', '#0055CC'), border: v('border-information', '#1D7AFC'), bold: v('background-information-bold', '#0C66E4') },
  discovery: { bg: v('background-discovery', '#F3F0FF'), text: v('text-discovery', '#5E4DB2'), border: v('border-discovery', '#8F7EE7'), bold: v('background-discovery-bold', '#6E5DC6') },
  neutralTone: { bg: v('background-neutral', '#091E420F'), text: v('text-subtle', '#44546F'), border: v('border', '#091E4224'), bold: v('background-neutral-bold', '#44546F') },

  font: 'var(--ds-font-family-body, ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif)',
  fontMono: 'var(--ds-font-family-code, ui-monospace, Menlo, Consolas, monospace)',
  radius: 4,
  radiusLarge: 8,
};

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'discovery' | 'neutralTone';

export const STATUS_TONE: Record<string, Tone> = {
  ON_TRACK: 'success',
  AT_RISK: 'warning',
  OFF_TRACK: 'danger',
};

export const STATUS_LABEL: Record<string, string> = {
  ON_TRACK: 'On track',
  AT_RISK: 'At risk',
  OFF_TRACK: 'Off track',
};
