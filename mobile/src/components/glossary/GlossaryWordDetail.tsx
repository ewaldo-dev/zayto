import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";

interface GlossaryWordDetailProps {
  /** Shown as given: the caller decides whether annotations are stripped. */
  serto?: string | null;
  latin: string;
  translationNl: string;
  meta?: string | null;
  /** Actions such as a pronunciation control. */
  children?: React.ReactNode;
}

/** Single glossary word: Serto, Latin, Dutch translation and an optional meta line. */
export const GlossaryWordDetail: React.FC<GlossaryWordDetailProps> = ({
  serto,
  latin,
  translationNl,
  meta,
  children,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View style={styles.container}>
      {serto ? (
        <Text style={[styles.serto, { color: theme.textPrimary }]}>{padSertoText(serto)}</Text>
      ) : null}
      <Text style={[styles.latin, { color: theme.primaryText }]}>{latin}</Text>
      <Text style={[styles.translation, { color: theme.textPrimary }]}>{translationNl}</Text>
      {meta ? <Text style={[styles.meta, { color: theme.textMuted }]}>{meta}</Text> : null}
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  serto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 26,
    lineHeight: 42,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  latin: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
  },
  translation: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 22,
  },
  meta: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
});
