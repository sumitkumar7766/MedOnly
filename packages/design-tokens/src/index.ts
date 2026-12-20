export const brand = {
  name: 'MedOnly',
  tagline: 'Better Healthcare. Smarter Decisions. Lower Costs.',
  currency: 'INR',
  currencySymbol: '₹',
} as const;

export const colors = {
  // Primary Glassmorphism mint & teal healthcare palette
  primaryTeal: '#0AA58F',
  primaryTealDark: '#087B70',
  secondaryTeal: '#39B980',
  lightMint: '#DDF8EE',
  mintBg: '#EFFAF6',
  blueBg: '#F1F7FF',
  lavenderBg: '#F6F3FF',
  navy: '#172B3A',
  accentBlue: '#4D91F7',
  accentPurple: '#9277E8',
  accentGreen: '#39B980',
  accentOrange: '#F2A34A',
  accentPink: '#E985AF',
  // Glass surface tokens
  glassWhite: 'rgba(255, 255, 255, 0.72)',
  glassStrong: 'rgba(255, 255, 255, 0.86)',
  glassBorder: 'rgba(255, 255, 255, 0.88)',
  // Compatibility aliases for mobile & shared consumers
  sageDeep: '#087B70',
  sageMid: '#0AA58F',
  sageSoft: '#DDF8EE',
  sageTint: '#EFFAF6',
  sageMist: '#C8F0E2',
  obsidian: '#172B3A',
  slatePillBg: '#F1F7FF',
  slatePillSoft: '#F6F3FF',
  heartRed: '#E985AF',
  heartBg: '#FCECF3',
  white: '#FFFFFF',
  mainText: '#182B35',
  secondaryText: '#667780',
  mutedText: '#899AA3',
  success: '#39B980',
  successBg: '#E6F7EF',
  warning: '#F2A34A',
  warningBg: '#FEF4E4',
  danger: '#DC2626',
  dangerBg: '#FDECEC',
  info: '#4D91F7',
  infoBg: '#EDF4FF',
  pageBackground: '#F8FBFA',
  surfaceMuted: '#EFFAF6',
  border: '#E4EBED',
  borderStrong: '#CBD7DB',
} as const;

export const typography = {
  fontFamily: 'Inter, Manrope, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  displayFamily: 'Manrope, Inter, -apple-system, BlinkMacSystemFont, sans-serif',
  sizes: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 34,
    '4xl': 42,
    hero: 58,
  },
  weights: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
    extrabold: '800',
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,
} as const;

export const radii = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  '2xl': 26,
  full: 9999,
} as const;

export const shadows = {
  sm: '0 2px 10px -2px rgba(23, 43, 58, 0.06)',
  md: '0 10px 32px -12px rgba(23, 43, 58, 0.08)',
  lg: '0 18px 44px -16px rgba(8, 123, 112, 0.14)',
} as const;

export const designTokens = {
  brand,
  colors,
  typography,
  spacing,
  radii,
  shadows,
} as const;
