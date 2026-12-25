export interface ThemeColors {
  bg: string;
  card: string;
  cardAlt: string;
  text: string;
  secondary: string;
  border: string;
  inputBg: string;
  tabBar: string;
  headerBg: string;
  overlay: string;
  shadow: string;
  // Accents (ALWAYS pair with onPastel #1F2A44 on pastel fills)
  primary: string;
  primarySoft: string;
  mint: string;
  lavender: string;
  butter: string;
  peach: string;
  rose: string;
  onPastel: string;
  // Semantic high-contrast text accents adjusted per theme
  dangerText: string;
  successText: string;
  primaryText: string;
  isDark: boolean;
}

export const PASTEL_ACCENTS = {
  primary: '#A9CBF0',
  mint: '#BFE8D5',
  lavender: '#D9CCF5',
  butter: '#FFE9A8',
  peach: '#FFD3BA',
  rose: '#F8C8D0',
  onPastel: '#1F2A44',
} as const;

export const LIGHT_COLORS: ThemeColors = {
  bg: '#F7FAFF',
  card: '#FFFFFF',
  cardAlt: '#EDF3FC',
  text: '#1F2A44',
  secondary: '#5A6785',
  border: '#DCE6F5',
  inputBg: '#F1F5FC',
  tabBar: '#FFFFFF',
  headerBg: '#F7FAFF',
  overlay: 'rgba(20, 30, 52, 0.45)',
  shadow: '#1F2A44',
  primary: PASTEL_ACCENTS.primary,
  primarySoft: '#DCEBFA',
  mint: PASTEL_ACCENTS.mint,
  lavender: PASTEL_ACCENTS.lavender,
  butter: PASTEL_ACCENTS.butter,
  peach: PASTEL_ACCENTS.peach,
  rose: PASTEL_ACCENTS.rose,
  onPastel: PASTEL_ACCENTS.onPastel,
  dangerText: '#9F2A3E',
  successText: '#1C5E45',
  primaryText: '#234C7C',
  isDark: false,
};

export const DARK_COLORS: ThemeColors = {
  bg: '#121826',
  card: '#1B2335',
  cardAlt: '#242E45',
  text: '#EEF3FF',
  secondary: '#A9B4CC',
  border: '#2E3A54',
  inputBg: '#161E2E',
  tabBar: '#171F30',
  headerBg: '#121826',
  overlay: 'rgba(7, 10, 18, 0.68)',
  shadow: '#000000',
  primary: PASTEL_ACCENTS.primary,
  primarySoft: '#243552',
  mint: PASTEL_ACCENTS.mint,
  lavender: PASTEL_ACCENTS.lavender,
  butter: PASTEL_ACCENTS.butter,
  peach: PASTEL_ACCENTS.peach,
  rose: PASTEL_ACCENTS.rose,
  onPastel: PASTEL_ACCENTS.onPastel,
  dangerText: '#F8A8B6',
  successText: '#9EE2C4',
  primaryText: '#A9CBF0',
  isDark: true,
};

export const FONTS = {
  headingSemiBold: 'BricolageGrotesque_600SemiBold',
  headingBold: 'BricolageGrotesque_700Bold',
  body: 'Figtree_400Regular',
  bodyMedium: 'Figtree_500Medium',
  bodySemiBold: 'Figtree_600SemiBold',
  bodyBold: 'Figtree_700Bold',
} as const;

export const RADIUS = {
  card: 16,
  input: 12,
  pill: 9999,
  small: 8,
} as const;

export const SPACE = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const SHIPPING_FEE = 49;
export const PROTECTION_FEE = 25;
