import { useAppStore } from "../store/useAppStore";

export type ThemeMode = "light" | "dark";

export const SURYOYE_PALETTE = {
  // Light Mode (Midyat Limestone & Parchment)
  light: {
    background: "#F6F0E6",
    surface: "#EFE6D5",
    surfaceElevated: "#FAF6F0",
    border: "#DFD3BD",
    archStroke: "#C9B99B",
    textPrimary: "#231F1C",
    textSecondary: "#5C5349",
    textMuted: "#665B50",
    primary: "#8C1D24",
    primarySoft: "rgba(140, 29, 36, 0.12)",
    gold: "#D4AF37",
    saffron: "#E09F3E",
    goldSoft: "rgba(212, 175, 55, 0.16)",
    terracotta: "#914427",
    terracottaSoft: "rgba(145, 68, 39, 0.12)",
    olive: "#4A5D4E",
    oliveSoft: "rgba(74, 93, 78, 0.15)",
    success: "#2E6F40",
    warning: "#D9822B",
    error: "#B91C1C",
    primaryText: "#8C1D24",
    goldText: "#7A5B00",
    saffronText: "#8A5104",
    terracottaText: "#914427",
    oliveText: "#4A5D4E",
    successText: "#2E6F40",
    warningText: "#8C4D06",
    errorText: "#B91C1C",
    goldBorder: "#966E08",
    saffronIndicator: "#B26B07",
    onPrimary: "#FFFFFF",
    onPrimaryMuted: "rgba(255, 255, 255, 0.86)",
    onGold: "#231F1C",
    onSaffron: "#231F1C",
    onSaffronMuted: "rgba(35, 31, 28, 0.82)",
    onTerracotta: "#FFFFFF",
    onTerracottaMuted: "rgba(255, 255, 255, 0.86)",
    onOlive: "#FFFFFF",
    onSuccess: "#FFFFFF",
    onWarning: "#231F1C",
    onError: "#FFFFFF",
    onSolid: "#FFFFFF",
    onSolidMuted: "rgba(255, 255, 255, 0.86)",
    onSaffronInk: "#E09F3E",
  },

  // Dark Mode (Mesopotamian Night / Basalt & Copper)
  dark: {
    background: "#161412",
    surface: "#211E1A",
    surfaceElevated: "#2B2722",
    border: "#38322B",
    archStroke: "#4F463B",
    textPrimary: "#F5EFE6",
    textSecondary: "#C4B7A6",
    textMuted: "#ADA192",
    primary: "#A8242C",
    primarySoft: "rgba(229, 115, 123, 0.16)",
    gold: "#D4AF37",
    saffron: "#E09F3E",
    goldSoft: "rgba(212, 175, 55, 0.16)",
    terracotta: "#9E4F2F",
    terracottaSoft: "rgba(223, 146, 112, 0.16)",
    olive: "#4A5D4E",
    oliveSoft: "rgba(150, 176, 154, 0.16)",
    success: "#2E6F40",
    warning: "#D9822B",
    error: "#B91C1C",
    primaryText: "#EB8088",
    goldText: "#DEC054",
    saffronText: "#E8AE52",
    terracottaText: "#DF9270",
    oliveText: "#96B09A",
    successText: "#68BA7E",
    warningText: "#F0A854",
    errorText: "#F27979",
    goldBorder: "#D4AF37",
    saffronIndicator: "#E09F3E",
    onPrimary: "#FFFFFF",
    onPrimaryMuted: "rgba(255, 255, 255, 0.88)",
    onGold: "#231F1C",
    onSaffron: "#231F1C",
    onSaffronMuted: "rgba(35, 31, 28, 0.82)",
    onTerracotta: "#FFFFFF",
    onTerracottaMuted: "rgba(255, 255, 255, 0.88)",
    onOlive: "#FFFFFF",
    onSuccess: "#FFFFFF",
    onWarning: "#231F1C",
    onError: "#FFFFFF",
    onSolid: "#FFFFFF",
    onSolidMuted: "rgba(255, 255, 255, 0.88)",
    onSaffronInk: "#E09F3E",
  },
} as const;

export interface SuryoyeTheme {
  isDark: boolean;
  // Neutrals
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  archStroke: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  // Brand & status fills / soft tints
  primary: string;
  primarySoft: string;
  gold: string;
  saffron: string;
  goldSoft: string;
  terracotta: string;
  terracottaSoft: string;
  olive: string;
  oliveSoft: string;
  success: string;
  warning: string;
  error: string;
  // WCAG AA foreground tokens for neutral/soft surfaces (>= 4.5:1)
  primaryText: string;
  goldText: string;
  saffronText: string;
  terracottaText: string;
  oliveText: string;
  successText: string;
  warningText: string;
  errorText: string;
  // WCAG 1.4.11 graphical indicator & active border tokens (>= 3.0:1)
  goldBorder: string;
  saffronIndicator: string;
  // Foreground tokens for solid accent fills (>= 4.5:1)
  onPrimary: string;
  onPrimaryMuted: string;
  onGold: string;
  onSaffron: string;
  onSaffronMuted: string;
  onTerracotta: string;
  onTerracottaMuted: string;
  onOlive: string;
  onSuccess: string;
  onWarning: string;
  onError: string;
  // Generic foreground tokens for solid accent cards (primary/terracotta/olive/error)
  onSolid: string;
  onSolidMuted: string;
  // Foreground on the dark ink surface (onSaffron) used by saffron-card buttons
  onSaffronInk: string;
}

/**
 * Applies an alpha channel to a `#RRGGBB` theme color for translucent overlays.
 */
export function withAlpha(hexColor: string, alpha: number): string {
  const hex = hexColor.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
    throw new Error(`withAlpha expects a #RRGGBB color, received "${hexColor}"`);
  }
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const LIGHT_THEME: SuryoyeTheme = Object.freeze({
  isDark: false,
  ...SURYOYE_PALETTE.light,
});

const DARK_THEME: SuryoyeTheme = Object.freeze({
  isDark: true,
  ...SURYOYE_PALETTE.dark,
});

/**
 * Pure theme builder returning frozen singletons for stable references in React.memo/useMemo.
 */
export function buildSuryoyeTheme(mode: ThemeMode): SuryoyeTheme {
  return mode === "dark" ? DARK_THEME : LIGHT_THEME;
}

export function useSuryoyeTheme(): SuryoyeTheme {
  const themeMode = useAppStore((s) => s.themeMode);
  return buildSuryoyeTheme(themeMode === "dark" ? "dark" : "light");
}
