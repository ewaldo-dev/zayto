import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../engine/suraytLinguistics";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { ScriptDisplayMode, useAppStore } from "../../store/useAppStore";
import { DualScriptText } from "./DualScriptText";

interface ScriptSplitRowProps {
  latin: string;
  serto?: string | null;
  /** Dutch line under the Latin; stays visible in every script mode. */
  caption?: string;
  color?: string;
  captionColor?: string;
  forceMode?: ScriptDisplayMode;
  /** Optional prefix so multiple split rows on one screen keep unique testIDs. */
  testID?: string;
}

/**
 * One Surayt heading in two columns: Latin starts on the left, Serto ends on the right.
 * Serto wraps to its own line, still right-aligned, when both do not fit.
 */
export const ScriptSplitRow: React.FC<ScriptSplitRowProps> = ({
  latin,
  serto,
  caption,
  color,
  captionColor,
  forceMode,
  testID,
}) => {
  const theme = useSuryoyeTheme();
  const storeScriptMode = useAppStore((s) => s.scriptMode);
  const mode = forceMode ?? storeScriptMode;
  const cleanedSerto = cleanSertoDisplay(serto);
  const cleanedLatin = cleanLatinDisplay(latin);
  const showSerto = mode !== "latin_only" && Boolean(cleanedSerto);
  // Without Serto the Latin stays, so the heading is never empty; skip empty Latin text too.
  const showLatin = (mode !== "serto_only" || !showSerto) && Boolean(cleanedLatin);

  // A caption makes the left side two lines: centre Serto on the block, not on line one.
  return (
    <View testID={testID} style={[styles.row, caption ? styles.centred : null]}>
      {showLatin || caption ? (
        <View testID={testID ? `${testID}-left` : undefined} style={styles.left}>
          {showLatin ? (
            <DualScriptText
              latin={cleanedLatin}
              variant="lg"
              bold
              color={color}
              forceMode="latin_only"
              cleanAnnotations={false}
            />
          ) : null}
          {caption ? (
            <Text style={[styles.caption, { color: captionColor ?? theme.textSecondary }]}>
              {caption}
            </Text>
          ) : null}
        </View>
      ) : null}
      {showSerto ? (
        <View testID={testID ? `${testID}-serto` : undefined} style={styles.serto}>
          <DualScriptText
            serto={cleanedSerto}
            variant="xl"
            color={color}
            forceMode="serto_only"
            cleanAnnotations={false}
          />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    columnGap: 12,
    rowGap: 4,
  },
  centred: {
    alignItems: "center",
  },
  left: {
    flexShrink: 1,
    minWidth: 0,
    maxWidth: "100%",
  },
  caption: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
  },
  serto: {
    marginLeft: "auto",
    flexShrink: 1,
    minWidth: 0,
    maxWidth: "100%",
    alignItems: "flex-end",
  },
});
