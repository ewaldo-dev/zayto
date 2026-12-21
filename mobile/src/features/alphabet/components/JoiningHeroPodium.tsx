import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Volume2 } from "lucide-react-native";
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
        <View
          style={[
            styles.stageBadge,
            { backgroundColor: isIsolated ? theme.surface : theme.primarySoft },
          ]}
        >
          <Text
            style={[
              styles.stageBadgeText,
              { color: isIsolated ? theme.textSecondary : theme.primaryText },
            ]}
          >
            {activeCard.stageBadgeNl}
          </Text>
        </View>

        {showBasisAnchor && (
          <Pressable
            onPress={onResetToIsolated}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Terug naar losse basisvorm van ${titleNl}`}
            style={({ pressed }) => [
              styles.basisAnchor,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            <Text style={[styles.basisLabel, { color: theme.textMuted }]}>Basis</Text>
            <Text style={[styles.basisGlyph, { color: theme.textPrimary }]}>
              {padSertoText(isolatedSerto)}
            </Text>
          </Pressable>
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
          <View style={[styles.audioPill, { backgroundColor: theme.primarySoft }]}>
            <Volume2 size={14} color={theme.primaryText} />
            <Text style={[styles.audioPillText, { color: theme.primaryText }]}>Beluister</Text>
          </View>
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
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 30,
    gap: 8,
  },
  stageBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  stageBadgeText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
  basisAnchor: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  basisLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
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
  audioPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
  },
  audioPillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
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
