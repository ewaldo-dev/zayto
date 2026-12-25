import React from "react";
import { StyleProp, Text, TextStyle, View, ViewStyle } from "react-native";
import {
  containsSyriacScript,
  getLatinTextStyle,
  getSertoTextStyle,
  padSertoText,
  preventOrphanWrap,
  resolveAdaptiveVariant,
  TypographyVariant,
} from "../../theme/typography";
import { useSuryoyeTheme } from "../../theme/colors";
import { ScriptDisplayMode } from "../../store/useAppStore";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../engine/suraytLinguistics";

export interface DualScriptTextProps {
  /** Vocalized Western Syriac (Serto) string with Zow'e vowel marks */
  serto?: string | null;
  /** Latin phonetic Surayt transliteration (e.g., 'šlomo', 'kṯowo') */
  latin?: string | null;
  /** Single string for automatic RTL/Serto vs. Latin detection */
  text?: string | null;
  /** Typography scale ('xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'hero') */
  variant?: TypographyVariant;
  /** Subtitle size for Latin transliteration in 'dual' mode */
  subtitleVariant?: TypographyVariant;
  bold?: boolean;
  color?: string;
  subtitleColor?: string;
  align?: "auto" | "left" | "right" | "center";
  /** Override the global scriptMode for specific exercises */
  forceMode?: ScriptDisplayMode;
  /** Which script renders as the primary heading in 'dual' mode */
  scriptPriority?: "serto_first" | "latin_first";
  /** Allow tapping to toggle between script modes */
  interactiveToggle?: boolean;
  /** Strip raw dictionary annotations like (m.) / (f.) from Latin display */
  cleanAnnotations?: boolean;
  /** Step down typography variant automatically for longer visible phrases */
  adaptiveScale?: boolean;
  /** Prevent single-word orphan wraps and enable balanced line breaking */
  balanceWrap?: boolean;
  style?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
}

const SUBTITLE_VARIANT_MAP: Record<TypographyVariant, TypographyVariant> = {
  xs: "xs",
  sm: "xs",
  md: "sm",
  lg: "md",
  xl: "md",
  "2xl": "lg",
  hero: "xl",
};

export const DualScriptText: React.FC<DualScriptTextProps> = ({
  serto,
  latin,
  text,
  variant = "md",
  subtitleVariant,
  bold = false,
  color,
  subtitleColor,
  align = "auto",
  forceMode,
  scriptPriority = "serto_first",
  cleanAnnotations = true,
  adaptiveScale = false,
  balanceWrap = false,
  style,
  containerStyle,
}) => {
  const theme = useSuryoyeTheme();
  const activeMode = forceMode ?? "dual";
  const displayLatin = cleanAnnotations ? cleanLatinDisplay(latin) : latin;
  const breakProps = balanceWrap
    ? {
        textBreakStrategy: "balanced" as const,
        lineBreakStrategyIOS: "push-out" as const,
      }
    : {};

  // Case 1: Single 'text' prop -> automatic Unicode script detection
  if (text !== undefined && text !== null && !serto && !latin) {
    const isSyriac = containsSyriacScript(text);
    const effectiveVariant = adaptiveScale
      ? resolveAdaptiveVariant(variant, {
          serto: isSyriac ? text : undefined,
          latin: isSyriac ? undefined : text,
          mode: isSyriac ? "serto_only" : "latin_only",
        })
      : variant;
    const baseStyle = isSyriac
      ? getSertoTextStyle(effectiveVariant, bold)
      : getLatinTextStyle(effectiveVariant, bold);
    const formatted = balanceWrap ? preventOrphanWrap(text) : text;

    return (
      <Text
        android_hyphenationFrequency="none"
        {...breakProps}
        style={[
          baseStyle,
          {
            maxWidth: "100%",
            color: color ?? theme.textPrimary,
            textAlign: align === "auto" ? (isSyriac ? "right" : "left") : align,
          },
          style,
        ]}
      >
        {isSyriac ? padSertoText(formatted) : formatted}
      </Text>
    );
  }

  // Case 2: Dual-Script (defaults to Serto + Latin)
  const effectiveSerto = cleanAnnotations ? cleanSertoDisplay(serto) : serto;
  const wrappedSerto = balanceWrap ? preventOrphanWrap(effectiveSerto) : (effectiveSerto ?? "");
  const wrappedLatin = balanceWrap ? preventOrphanWrap(displayLatin) : (displayLatin ?? "");
  const paddedSerto = wrappedSerto ? padSertoText(wrappedSerto) : "";

  const effectiveVariant = adaptiveScale
    ? resolveAdaptiveVariant(variant, {
        serto: effectiveSerto,
        latin: displayLatin,
        mode: activeMode,
      })
    : variant;

  const sertoStyle = getSertoTextStyle(effectiveVariant, bold);
  const sertoSubVariant = subtitleVariant ?? SUBTITLE_VARIANT_MAP[effectiveVariant];
  const sertoSubStyle = getSertoTextStyle(sertoSubVariant, false);
  const latPrimaryStyle = getLatinTextStyle(effectiveVariant, bold);
  const latSubVariant = subtitleVariant ?? SUBTITLE_VARIANT_MAP[effectiveVariant];
  const latSubStyle = getLatinTextStyle(latSubVariant, false);

  const renderContent = () => {
    if (activeMode === "serto_only" && paddedSerto) {
      return (
        <Text
          android_hyphenationFrequency="none"
          {...breakProps}
          style={[
            sertoStyle,
            {
              maxWidth: "100%",
              color: color ?? theme.textPrimary,
              textAlign: align === "auto" ? "right" : align,
            },
            style,
          ]}
        >
          {paddedSerto}
        </Text>
      );
    }

    if (activeMode === "latin_only" && wrappedLatin) {
      return (
        <Text
          android_hyphenationFrequency="none"
          {...breakProps}
          style={[
            latPrimaryStyle,
            {
              maxWidth: "100%",
              color: color ?? theme.textPrimary,
              textAlign: align === "auto" ? "left" : align,
            },
            style,
          ]}
        >
          {wrappedLatin}
        </Text>
      );
    }

    if (scriptPriority === "latin_first" && wrappedLatin) {
      return (
        <View
          style={[
            {
              maxWidth: "100%",
              alignItems:
                align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start",
            },
            containerStyle,
          ]}
        >
          <Text
            android_hyphenationFrequency="none"
            {...breakProps}
            style={[
              latPrimaryStyle,
              {
                maxWidth: "100%",
                color: color ?? theme.textPrimary,
                textAlign: align === "center" ? "center" : "left",
              },
              style,
            ]}
          >
            {wrappedLatin}
          </Text>

          {paddedSerto ? (
            <Text
              android_hyphenationFrequency="none"
              {...breakProps}
              style={[
                sertoSubStyle,
                {
                  maxWidth: "100%",
                  color: subtitleColor ?? theme.textSecondary,
                  marginTop: 2,
                  textAlign: align === "center" ? "center" : "right",
                },
              ]}
            >
              {paddedSerto}
            </Text>
          ) : null}
        </View>
      );
    }

    // Default: 'dual' (prominent Serto in Regular + subtle Latin subtitle)
    return (
      <View
        style={[
          {
            maxWidth: "100%",
            alignItems:
              align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start",
          },
          containerStyle,
        ]}
      >
        {paddedSerto ? (
          <Text
            android_hyphenationFrequency="none"
            {...breakProps}
            style={[
              sertoStyle,
              {
                maxWidth: "100%",
                color: color ?? theme.textPrimary,
                textAlign: align === "center" ? "center" : "right",
              },
              style,
            ]}
          >
            {paddedSerto}
          </Text>
        ) : null}

        {wrappedLatin ? (
          <Text
            android_hyphenationFrequency="none"
            {...breakProps}
            style={[
              latSubStyle,
              {
                maxWidth: "100%",
                color: subtitleColor ?? theme.textSecondary,
                marginTop: 2,
                textAlign: align === "center" ? "center" : "left",
              },
            ]}
          >
            {wrappedLatin}
          </Text>
        ) : null}
      </View>
    );
  };

  return renderContent();
};
