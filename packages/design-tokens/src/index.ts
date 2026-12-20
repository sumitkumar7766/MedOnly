export const brand = {
  name: 'MedOnly',
  tagline: 'Better Healthcare. Smarter Decisions. Lower Costs.',
  currency: 'INR',
  currencySymbol: '₹',
} as const;

export const colors = {
  // Primary sage-green Smart HealthCare palette
  primaryTeal: '#6E8967',
  primaryTealDark: '#556E4F',
  secondaryTeal: '#8AA383',
  lightMint: '#E4ECE2',
  // Extended Smart HealthCare semantic tokens
  sageDeep: '#627B5C',
  sageMid: '#869E7F',
  sageSoft: '#DCE6D9',
  sageTint: '#EFF3EE',
  sageMist: '#C8DAC3',
  obsidian: '#0B0D0C',
  slatePillBg: '#D8E2ED',
  slatePillSoft: '#E6ECF3',
  heartRed: '#E94E66',
  heartBg: '#FDE8EC',
  glassWhite: 'rgba(255, 255, 255, 0.78)',
  glassBorder: 'rgba(255, 255, 255, 0.65)',
  white: '#FFFFFF',
  mainText: '#141B16',
  secondaryText: '#5F6B62',
  mutedText: '#8A958D',
  success: '#4B7A47',
  successBg: '#E1EFE0',
  warning: '#B9781A',
  warningBg: '#FBF1DF',
  danger: '#C9444B',
  dangerBg: '#FCE8E9',
  info: '#496E91',
  infoBg: '#E2EBF4',
  pageBackground: '#ECF1EB',
  surfaceMuted: '#E5ECE4',
  border: '#DCE4DA',
  borderStrong: '#C5D1C2',
} as const;

export const typography = {
  fontFamily: '"Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  sizes: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,
  },
  weights: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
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
  lg: 20,
  xl: 26,
  full: 9999,
} as const;

export const shadows = {
  sm: '0 2px 8px -2px rgba(20, 27, 22, 0.06)',
  md: '0 10px 26px -8px rgba(38, 56, 39, 0.12)',
  lg: '0 20px 44px -14px rgba(38, 56, 39, 0.18)',
} as const;

export const designTokens = {
  brand,
  colors,
  typography,
  spacing,
  radii,
  shadows,
} as const;
