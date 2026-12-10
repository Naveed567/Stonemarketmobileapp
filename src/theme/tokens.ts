/**
 * Design tokens — mirrored from the buyer site
 * (web repo: apps/user-ui/src/app/global.css + tailwind.config.js).
 * Change a brand value there first, then here.
 */

/** The brand green scale (Tailwind `emerald` / `brand` on the web). */
export const brandScale = {
  50: '#EEF5F0',
  100: '#D9EADF',
  200: '#B3D3BE',
  300: '#84B596',
  400: '#529470',
  500: '#2F7A53',
  600: '#085E3C',
  700: '#074A30',
  800: '#173A2A',
  900: '#112B1F',
  950: '#0A1B13',
} as const;

export interface ThemeColors {
  /** Page background (cream). */
  page: string;
  /** Cards, sheets, inputs. */
  surface: string;
  /** Quiet fills: skeletons, pressed rows, disabled inputs. */
  surfaceAlt: string;
  brand: string;
  brandPressed: string;
  brandDark: string;
  brandTint: string;
  onBrand: string;
  ink: string;
  muted: string;
  subtle: string;
  line: string;
  lineStrong: string;
  danger: string;
  dangerTint: string;
  warning: string;
  warningTint: string;
  success: string;
  successTint: string;
  info: string;
  infoTint: string;
  overlay: string;
  mediaBackdrop: string;
  white: string;
}

export const lightColors: ThemeColors = {
  page: '#F7F5EF',
  surface: '#FFFFFF',
  surfaceAlt: '#F1EEE6',
  brand: brandScale[600],
  brandPressed: brandScale[700],
  brandDark: brandScale[800],
  brandTint: '#E8F0EA',
  onBrand: '#FFFFFF',
  ink: '#131A16',
  muted: '#5F6B65',
  subtle: '#8B958F',
  line: '#E7E3D8',
  lineStrong: '#D5D0C2',
  danger: '#B3261E',
  dangerTint: '#FBEAE8',
  warning: '#9A5B00',
  warningTint: '#FFF3DC',
  success: brandScale[500],
  successTint: brandScale[50],
  info: '#1F5F8B',
  infoTint: '#E6F0F7',
  overlay: 'rgba(19, 26, 22, 0.48)',
  mediaBackdrop: '#0A1B13',
  white: '#FFFFFF',
};

/** 4-pt spacing scale. */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

/** Radii — `card` and `pill` match the web's rounded-card / rounded-pill. */
export const radii = {
  xs: 6,
  sm: 10,
  md: 14,
  card: 20,
  search: 28,
  pill: 999,
} as const;

/** Soft green-tinted shadows (web: shadow-card / shadow-search). */
export const shadows = {
  none: {},
  card: {
    shadowColor: '#173A2A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 2,
  },
  raised: {
    shadowColor: '#173A2A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 6,
  },
} as const;

/** Minimum touch target (points). */
export const HIT_TARGET = 44;

export const layout = {
  screenPadding: spacing.lg,
  maxContentWidth: 560,
  tabBarHeight: 60,
} as const;
