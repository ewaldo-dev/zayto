import React from "react";
import { useIsFocused } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowRight } from "lucide-react-native";
import { GlassRim, LavaBackground, SmoothProgressBar } from "@suryoye-ui";
import { computeVisibleProgressPct } from "../../../core/progress/goalGradientModel";
import { useSuryoyeTheme, withAlpha } from "../../../theme/colors";
import { padSertoText, SERTO_LINE_HEIGHT_SCALE, SURAYT_FONTS } from "../../../theme/typography";
import { ActivePathCardModel } from "./activePathCardModel";

interface ActivePathCardProps {
  model: ActivePathCardModel;
  onPress: () => void;
}

const CARD_RADIUS = 18;
const SERTO_PREVIEW_FONT_SIZE = 18;
const SERTO_PREVIEW_LINE_HEIGHT = Math.round(SERTO_PREVIEW_FONT_SIZE * SERTO_LINE_HEIGHT_SCALE);

/**
 * Shared active-progress hero card for the Learning Path (chapters, chapter exams,
 * phase exams, and Part 1 script lessons).
 *
 * Uses a single open color surface with generous internal breathing room, a subtle
 * right-aligned ArrowRight affordance (no duplicate icon circle or dark footer bar),
 * Android-safe Serto rendering, and an edge-to-edge bottom progress line for in-progress lessons.
 */
export const ActivePathCard: React.FC<ActivePathCardProps> = ({ model, onPress }) => {
  const theme = useSuryoyeTheme();
  const isFocused = useIsFocused();

  const isDarkInk = model.tone === "saffron";
  const isTerracotta = model.tone === "terracotta";
  const backgroundColor = isTerracotta
    ? theme.terracotta
    : isDarkInk
      ? theme.saffron
      : theme.primary;

  const titleColor = isDarkInk
    ? theme.onSaffron
    : isTerracotta
      ? theme.onTerracotta
      : theme.onPrimary;
  const mutedInk = isDarkInk
    ? theme.onSaffronMuted
    : isTerracotta
      ? theme.onTerracottaMuted
      : theme.onPrimaryMuted;
  const kickerColor = mutedInk;
  const subtitleColor = mutedInk;
  const sertoColor = titleColor;
  const metaColor = mutedInk;
  const arrowColor = mutedInk;
  const trackColor = isDarkInk
    ? withAlpha(theme.onSaffron, 0.16)
    : withAlpha(theme.onPrimary, 0.22);
  const fillColor = titleColor;

  const hasProgress = typeof model.progressPercent === "number" && model.progressPercent > 0;
  const accessibilityLabel = model.kickerNl
    ? `${model.kickerNl}: ${model.titleNl}. ${model.accessibilityActionNl}`
    : `${model.titleNl}. ${model.accessibilityActionNl}`;

  return (
    <View style={[styles.shell, { backgroundColor }]}>
      {/* Behind the text. Saffron stays flat: its dark ink has no lava pair. */}
      {!isDarkInk && (
        <>
          <LavaBackground
            radius={CARD_RADIUS}
            tone={isTerracotta ? "terracotta" : "bordeaux"}
            animated={isFocused}
          />
          <GlassRim radius={CARD_RADIUS} />
        </>
      )}
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [
          styles.pressable,
          {
            opacity: pressed ? 0.92 : 1,
            transform: [{ scale: pressed ? 0.99 : 1 }],
          },
        ]}
      >
        <View style={styles.row}>
          <View style={styles.textCol}>
            {Boolean(model.kickerNl) && (
              <Text style={[styles.kicker, { color: kickerColor }]}>{model.kickerNl}</Text>
            )}

            <Text style={[styles.title, { color: titleColor }]} numberOfLines={2}>
              {model.titleNl}
            </Text>

            {Boolean(model.subtitleNl) && (
              <Text style={[styles.subtitle, { color: subtitleColor }]} numberOfLines={2}>
                {model.subtitleNl}
              </Text>
            )}

            {(Boolean(model.sertoText) || Boolean(model.latinSubtitleNl)) && (
              <View style={styles.sertoRow}>
                {Boolean(model.sertoText) && (
                  <Text style={[styles.sertoText, { color: sertoColor }]} numberOfLines={2}>
                    {padSertoText(model.sertoText)}
                  </Text>
                )}
                {Boolean(model.latinSubtitleNl) && (
                  <Text style={[styles.latinSub, { color: subtitleColor }]} numberOfLines={2}>
                    {model.latinSubtitleNl}
                  </Text>
                )}
              </View>
            )}

            {Boolean(model.metaNl) && (
              <Text style={[styles.meta, { color: metaColor }]}>{model.metaNl}</Text>
            )}
          </View>

          <ArrowRight size={18} color={arrowColor} strokeWidth={2.2} style={styles.arrow} />
        </View>

        {hasProgress && (
          <SmoothProgressBar
            fullWidth
            progressPct={computeVisibleProgressPct(model.progressPercent ?? 0, 100)}
            trackColor={trackColor}
            fillColor={fillColor}
            height={3.5}
            radius={0}
          />
        )}
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  shell: {
    borderRadius: CARD_RADIUS,
    marginVertical: 4,
    elevation: 3,
    overflow: "hidden",
  },
  pressable: {
    width: "100%",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
    paddingHorizontal: 16,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
  },
  kicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10.5,
    letterSpacing: 0.9,
    marginBottom: 3,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 18,
    lineHeight: 23,
  },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  sertoRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    marginTop: 3,
  },
  sertoText: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: SERTO_PREVIEW_FONT_SIZE,
    lineHeight: SERTO_PREVIEW_LINE_HEIGHT,
    writingDirection: "rtl",
    includeFontPadding: true,
    paddingHorizontal: 4,
  },
  latinSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 1,
  },
  meta: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 6,
  },
  arrow: {
    flexShrink: 0,
  },
});
