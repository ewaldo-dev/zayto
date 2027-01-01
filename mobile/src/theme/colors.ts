import { useAppStore } from "../store/useAppStore";

export type ThemeMode = "light" | "dark";

export const SURYOYE_PALETTE = {
  // Light Mode (Midyat Limestone & Parchment)
  light: {
    background: "#F7F3EB",
    surface: "#EFE9DD",
    surfaceElevated: "#FCFBF7",
    border: "#E6DFD2",
    borderStrong: "#D8CEBD",
    archStroke: "#C9B99B",
    inputBorder: "#DDD4C4",
    textPrimary: "#231E17",
    textSecondary: "#595146",
    textMuted: "#635A50",
    disabledSurface: "#ECE6DA",
    disabledText: "#948B7E",
    primary: "#832433",
    primarySoft: "rgba(131, 36, 51, 0.12)",
    activeCardBorder: "rgba(131, 36, 51, 0.28)",
    pressTint: "rgba(35, 30, 23, 0.06)",
    gold: "#D4AF37",
    saffron: "#E09F3E",
    goldSoft: "rgba(212, 175, 55, 0.16)",
    terracotta: "#914427",
    terracottaSoft: "rgba(145, 68, 39, 0.12)",
    olive: "#4A5D44",
    oliveSoft: "rgba(74, 93, 68, 0.14)",
    railCompleted: "#7E8A76",
    oliveFruit: "#A9AC4C",
    oliveFruitShade: "#7C8038",
    success: "#2E6F40",
    warning: "#D9822B",
    error: "#B33A3A",
    primaryText: "#832433",
    goldText: "#7A5B00",
    saffronText: "#8A5104",
    terracottaText: "#914427",
    oliveText: "#4A5D44",
    successText: "#2E6F40",
    warningText: "#8C4D06",
    errorText: "#A62E2E",
    goldBorder: "#966E08",
    saffronIndicator: "#B57A22",
    oliveIndicator: "#4A5D44",
    primaryIndicator: "#832433",
    switchTrackOff: "#786F63",
    vocabGrowing: "#82907A",
    vocabAlmost: "#566A4F",
    vocabMastered: "#334430",
    sheetBackdrop: "rgba(35, 30, 23, 0.35)",
    celebrationBackdrop: "#120E0C",
    sheetHandle: "#D6CDBA",
    onPrimary: "#FCFBF7",
    onPrimaryMuted: "rgba(252, 251, 247, 0.88)",
    onGold: "#231E17",
    onSaffron: "#231E17",
    onSaffronMuted: "rgba(35, 30, 23, 0.82)",
    onTerracotta: "#FCFBF7",
    onTerracottaMuted: "rgba(252, 251, 247, 0.88)",
    onOlive: "#FCFBF7",
    onSuccess: "#FCFBF7",
    onWarning: "#231E17",
    onError: "#FCFBF7",
    onSolid: "#FCFBF7",
    onSolidMuted: "rgba(252, 251, 247, 0.88)",
    onSaffronInk: "#E09F3E",
    heroLavaDeep: "#4D101B",
    heroLavaWarm: "#B0364A",
    heroLavaClayDeep: "#6A2E18",
    heroLavaClayWarm: "#A2512F",
  },

  // Dark Mode (Mesopotamian Night / Basalt & Copper)
  dark: {
    background: "#161412",
    surface: "#211E1A",
    surfaceElevated: "#2B2722",
    border: "#38322B",
    borderStrong: "#4C4339",
    archStroke: "#4F463B",
    inputBorder: "#4A4137",
    textPrimary: "#F5EFE6",
    textSecondary: "#C4B7A6",
    textMuted: "#ADA192",
    disabledSurface: "#27231E",
    disabledText: "#7F7568",
    primary: "#A8242C",
    primarySoft: "rgba(229, 115, 123, 0.16)",
    activeCardBorder: "rgba(235, 128, 136, 0.36)",
    pressTint: "rgba(245, 239, 230, 0.08)",
    gold: "#D4AF37",
    saffron: "#E09F3E",
    goldSoft: "rgba(212, 175, 55, 0.16)",
    terracotta: "#9E4F2F",
    terracottaSoft: "rgba(223, 146, 112, 0.16)",
    olive: "#4A5D44",
    oliveSoft: "rgba(150, 176, 154, 0.16)",
    railCompleted: "#5C7355",
    oliveFruit: "#A9AC4C",
    oliveFruitShade: "#7C8038",
    success: "#2E6F40",
    warning: "#D9822B",
    error: "#B33A3A",
    primaryText: "#EE8890",
    goldText: "#DEC054",
    saffronText: "#E8AE52",
    terracottaText: "#DF9270",
    oliveText: "#96B09A",
    successText: "#68BA7E",
    warningText: "#F0A854",
    errorText: "#F68C8C",
    goldBorder: "#D4AF37",
    saffronIndicator: "#E09F3E",
    oliveIndicator: "#84A488",
    primaryIndicator: "#E06B73",
    switchTrackOff: "#7D7366",
    vocabGrowing: "#647F69",
    vocabAlmost: "#8CA891",
    vocabMastered: "#CADFCE",
    sheetBackdrop: "rgba(15, 12, 10, 0.55)",
    celebrationBackdrop: "#120E0C",
    sheetHandle: "#5A5044",
    onPrimary: "#FCFBF7",
    onPrimaryMuted: "rgba(252, 251, 247, 0.88)",
    onGold: "#231E17",
    onSaffron: "#231E17",
    onSaffronMuted: "rgba(35, 30, 23, 0.82)",
    onTerracotta: "#FCFBF7",
    onTerracottaMuted: "rgba(252, 251, 247, 0.88)",
    onOlive: "#FCFBF7",
    onSuccess: "#FCFBF7",
    onWarning: "#231E17",
    onError: "#FCFBF7",
    onSolid: "#FCFBF7",
    onSolidMuted: "rgba(252, 251, 247, 0.88)",
    onSaffronInk: "#E09F3E",
    heroLavaDeep: "#520F19",
    heroLavaWarm: "#B0364A",
    heroLavaClayDeep: "#6A2E18",
    heroLavaClayWarm: "#A2512F",
  },
} as const;

export interface SuryoyeTheme {
  isDark: boolean;
  // Neutrals
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  borderStrong: string;
  archStroke: string;
  inputBorder: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  disabledSurface: string;
  disabledText: string;
  // Brand & status fills / soft tints
  primary: string;
  primarySoft: string;
  activeCardBorder: string;
  pressTint: string;
  gold: string;
  saffron: string;
  goldSoft: string;
  terracotta: string;
  terracottaSoft: string;
  olive: string;
  oliveSoft: string;
  railCompleted: string;
  oliveFruit: string;
  oliveFruitShade: string;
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
  oliveIndicator: string;
  primaryIndicator: string;
  switchTrackOff: string;
  // Neighboring parts of the vocabulary bar (>= 3.0:1 on the card, >= 1.5:1 between them)
  vocabGrowing: string;
  vocabAlmost: string;
  vocabMastered: string;
  // Overlays & chrome
  sheetBackdrop: string;
  celebrationBackdrop: string;
  sheetHandle: string;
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
  // Soft blobs that drift behind the bordeaux hero card; both keep the on* inks readable
  heroLavaDeep: string;
  heroLavaWarm: string;
  // The lighter pair for terracotta remediation cards
  heroLavaClayDeep: string;
  heroLavaClayWarm: string;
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
