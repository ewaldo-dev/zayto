import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Volume2 } from "lucide-react-native";
import { Pill, PILL_ICON_SIZE, resolvePillColors } from "../../../components/suryoye-ui/Pill";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { LetterJoiningFormCard } from "../model/letterJoiningModel";

interface JoiningHeroPodiumProps {
  activeCard: LetterJoiningFormCard;
  isolatedSerto: string;
  isRightOnly: boolean;
  titleNl: string;
  soundDisplay: string;
  hasAudio: boolean;
  onPlayAudio: () => void;
  onResetToIsolated: () => void;
}

/**
 * Unified Lesson 4 dynamic podium that morphs the central Serto glyph in place
 * with the selected RTL joining pill while preserving a clickable "Basis" mini-anchor
 * for simultaneous contrastive comparison and an unbroken HarfBuzz context strip.
 */
export const JoiningHeroPodium: React.FC<JoiningHeroPodiumProps> = ({
  activeCard,
  isolatedSerto,
  isRightOnly,
  titleNl,
  soundDisplay,
  hasAudio,
  onPlayAudio,
  onResetToIsolated,
}) => {
  const theme = useSuryoyeTheme();
  const isIsolated = activeCard.key === "isolated";
  const stageTone = isIsolated ? "neutral" : "primary";
  const audioPillColors = resolvePillColors("primary", theme);
  const showBasisAnchor = !isIsolated && !isRightOnly;
  const showContextWord = activeCard.contextSerto !== activeCard.glyphSerto;

  return (
    <View
      style={[
        styles.podiumCard,
        { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
      ]}
    >
      {/* Top metadata row: active positional badge + clickable Basis reference anchor */}
      <View style={styles.topRow}>
        <Pill label={activeCard.stageBadgeNl} size="sm" tone={stageTone} />

        {showBasisAnchor && (
          <Pill
            label="Basis"
            size="sm"
            tone="neutral"
            bordered
            accessibilityLabel={`Terug naar losse basisvorm van ${titleNl}`}
            trailingIcon={
              <Text style={[styles.basisGlyph, { color: theme.textPrimary }]}>
                {padSertoText(isolatedSerto)}
              </Text>
            }
            onPress={onResetToIsolated}
          />
        )}
      </View>

      {/* Main tappable Serto glyph stage with visual connection bridges */}
      <Pressable
        onPress={onPlayAudio}
        disabled={!hasAudio}
        accessibilityRole={hasAudio ? "button" : "text"}
        accessibilityLabel={hasAudio ? `Beluister ${titleNl}` : `Letter ${titleNl}`}
        style={({ pressed }) => [
          styles.glyphPressable,
          { transform: [{ scale: pressed && hasAudio ? 0.97 : 1 }] },
        ]}
      >
        <View style={styles.bridgeRow}>
          <View style={styles.bridgeSlot}>
            {activeCard.connectsLeft && (
              <View style={styles.bridgeInner}>
                <View style={[styles.bridgeDot, { backgroundColor: theme.primary }]} />
                <View style={[styles.bridgeLine, { borderColor: theme.primary }]} />
              </View>
            )}
          </View>

          <Text
            style={[
              styles.sertoHero,
              { color: isIsolated ? theme.textPrimary : theme.primaryText },
            ]}
          >
            {padSertoText(activeCard.glyphSerto)}
          </Text>

          <View style={styles.bridgeSlot}>
            {activeCard.connectsRight && (
              <View style={styles.bridgeInner}>
                <View style={[styles.bridgeLine, { borderColor: theme.primary }]} />
                <View style={[styles.bridgeDot, { backgroundColor: theme.primary }]} />
              </View>
            )}
          </View>
        </View>

        {hasAudio && (
          <Pill
            label="Beluister"
            size="sm"
            tone="primary"
            leadingIcon={
              <Volume2 size={PILL_ICON_SIZE.sm} color={audioPillColors.text} />
            }
          />
        )}
      </Pressable>

      {/* Integrated context strip inside the same podium (Spatial Contiguity) */}
      <View style={[styles.contextStrip, { borderTopColor: theme.border }]}>
        {showContextWord && (
          <View style={styles.contextWordRow}>
            <Text style={[styles.contextLabel, { color: theme.textMuted }]}>IN WOORD</Text>
            <View style={styles.contextWordColumn}>
              <Text style={[styles.contextSerto, { color: theme.textPrimary }]}>
                {padSertoText(activeCard.contextSerto)}
              </Text>
              <View style={styles.posBarsRow}>
                {activeCard.positionBars.map((isTarget, idx) => (
                  <View key={idx} style={styles.posSlot}>
                    <View
                      style={[
                        styles.posBar,
                        { backgroundColor: isTarget ? theme.primary : theme.border },
                      ]}
                    />
                    <Text
                      style={[
                        isTarget ? styles.soundGuideTarget : styles.soundGuideNeighbor,
                        { color: isTarget ? theme.primaryText : theme.textMuted },
                      ]}
                    >
                      {isTarget ? soundDisplay : activeCard.neighborSound}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}

        <Text style={[styles.captionText, { color: theme.textSecondary }]}>
          {activeCard.contextCaptionNl}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  podiumCard: {
    width: "100%",
    borderRadius: 24,
    borderWidth: 1.5,
    paddingTop: 12,
    paddingBottom: 12,
    paddingHorizontal: 14,
  },
  topRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 30,
    gap: 8,
  },
  basisGlyph: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 18,
    lineHeight: 28,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  glyphPressable: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
    gap: 4,
  },
  bridgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  bridgeSlot: {
    width: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  bridgeInner: {
    flexDirection: "row",
    alignItems: "center",
    width: 28,
  },
  bridgeLine: {
    flex: 1,
    borderBottomWidth: 2,
    borderStyle: "dashed",
  },
  bridgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  sertoHero: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 64,
    lineHeight: 94,
    paddingHorizontal: 14,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  contextStrip: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    gap: 4,
  },
  contextWordRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  contextLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  contextWordColumn: {
    alignItems: "center",
  },
  contextSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 28,
    lineHeight: 42,
    paddingHorizontal: 8,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  posBarsRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    marginTop: 1,
  },
  posSlot: {
    alignItems: "center",
    minWidth: 16,
  },
  posBar: {
    width: 16,
    height: 3,
    borderRadius: 2,
  },
  soundGuideTarget: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    marginTop: 2,
  },
  soundGuideNeighbor: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
    marginTop: 2,
  },
  captionText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    textAlign: "center",
  },
});
