export const brand = {
  name: 'MedOnly',
  tagline: 'Better Healthcare. Smarter Decisions. Lower Costs.',
  currency: 'INR',
  currencySymbol: '₹',
} as const;

export const colors = {
  primaryTeal: '#0D9488',
  primaryTealDark: '#0F766E',
  secondaryTeal: '#14B8A6',
  lightMint: '#E8F7F4',
  white: '#FFFFFF',
  mainText: '#172B35',
  secondaryText: '#64748B',
  mutedText: '#94A3B8',
  success: '#16A34A',
  successBg: '#DCFCE7',
  warning: '#F59E0B',
  warningBg: '#FEF3C7',
  danger: '#DC2626',
  dangerBg: '#FEE2E2',
  info: '#0284C7',
  infoBg: '#E0F2FE',
  pageBackground: '#F8FAFC',
  surfaceMuted: '#F1F5F9',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
} as const;

export const typography = {
  fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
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
  sm: 6,
  md: 10,
  lg: 14,
  xl: 18,
  full: 9999,
} as const;

export const shadows = {
  sm: '0 1px 2px 0 rgba(23, 43, 53, 0.05)',
  md: '0 4px 12px -2px rgba(23, 43, 53, 0.08)',
  lg: '0 12px 24px -6px rgba(23, 43, 53, 0.12)',
} as const;

export const designTokens = {
  brand,
  colors,
  typography,
  spacing,
  radii,
  shadows,
} as const;
