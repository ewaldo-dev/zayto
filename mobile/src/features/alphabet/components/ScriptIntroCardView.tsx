import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Volume2 } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { suraytAudio } from "../../../engine/audio";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { ScriptIntroCard } from "../engine/scriptCurriculum";
import { buildLetterJoiningForms } from "../model/alphabetHubModel";
import { ContrastTwinCard } from "./ContrastTwinCard";
import { getInteractiveJoiningCards, InteractiveJoiningPicker } from "./InteractiveJoiningPicker";
import { JoiningHeroPodium } from "./JoiningHeroPodium";

interface ScriptIntroCardViewProps {
  card: ScriptIntroCard;
  joiningIndex?: number;
  visitedJoiningIndices?: readonly number[];
  onSelectJoiningIndex?: (index: number) => void;
}

/**
 * Renders a Serto word with an optional target letter highlighted in primary crimson,
 * keeping every nested segment explicitly in NotoSansSyriacWestern-Regular (AGENTS.md).
 */
function HighlightedSertoWord({
  word,
  highlight,
  baseColor,
  highlightColor,
}: {
  word: string;
  highlight: string | null;
  baseColor: string;
  highlightColor: string;
}) {
  const padded = padSertoText(word);
  if (!highlight) {
    return <Text style={[styles.exampleSerto, { color: baseColor }]}>{padded}</Text>;
  }
  const idx = padded.indexOf(highlight);
  if (idx < 0) {
    return <Text style={[styles.exampleSerto, { color: baseColor }]}>{padded}</Text>;
  }
  const before = padded.slice(0, idx);
  const match = padded.slice(idx, idx + highlight.length);
  const after = padded.slice(idx + highlight.length);
  return (
    <Text style={[styles.exampleSerto, { color: baseColor }]}>
      {before}
      <Text style={[styles.exampleSertoMatch, { color: highlightColor }]}>{match}</Text>
      {after}
    </Text>
  );
}

/**
 * Calm, single-anchor introduction view for one Serto letter, variant, or Zow'o vowel.
 * - Lessons 1-3: hero tappable audio tile + primary sound + acrophonic name + optional twin/phonetic cue.
 * - Lesson 4: adds a 2-column numbered joining-forms grid (JoiningFormsSection) and vertical example word.
 */
export const ScriptIntroCardView: React.FC<ScriptIntroCardViewProps> = ({
  card,
  joiningIndex,
  visitedJoiningIndices,
  onSelectJoiningIndex,
}) => {
  const theme = useSuryoyeTheme();
  const hasMainAudio = Boolean(card.audioUrl || card.audioAltUrl);
  const isRightOnly = card.joiningType === "right_only";

  const playMainAudio = () => {
    if (!hasMainAudio) return;
    Haptics.selectionAsync();
    suraytAudio.playPronunciation(card.id, card.audioUrl, 1.0, card.audioAltUrl);
  };

  const playExampleAudio = () => {
    if (!card.exampleWord?.audioUrl && !card.exampleWord?.audioAltUrl) return;
    Haptics.selectionAsync();
    suraytAudio.playPronunciation(
      `${card.id}_ex`,
      card.exampleWord.audioUrl,
      1.0,
      card.exampleWord.audioAltUrl
    );
  };

  const hasExampleAudio = Boolean(card.exampleWord?.audioUrl || card.exampleWord?.audioAltUrl);
  const isolatedSerto = card.forms?.isolated || card.sertoMain;
  const joiningModel = useMemo(
    () =>
      card.forms
        ? buildLetterJoiningForms({
            sertoIsolated: isolatedSerto,
            joiningType: isRightOnly ? "right_only" : "dual",
          })
        : null,
    [card.forms, isolatedSerto, isRightOnly]
  );
  const joiningCards = joiningModel ? getInteractiveJoiningCards(joiningModel) : [];
  const safeJoiningIndex = Math.min(
    Math.max(0, joiningIndex ?? 0),
    Math.max(0, joiningCards.length - 1)
  );
  const activeJoiningCard = joiningCards[safeJoiningIndex] ?? null;

  return (
    <View style={styles.container}>
      {joiningModel && activeJoiningCard ? (
        <JoiningHeroPodium
          activeCard={activeJoiningCard}
          isolatedSerto={isolatedSerto}
          isRightOnly={isRightOnly}
          titleNl={card.titleNl}
          soundDisplay={card.soundDisplay}
          hasAudio={hasMainAudio}
          onPlayAudio={playMainAudio}
          onResetToIsolated={() => onSelectJoiningIndex?.(0)}
        />
      ) : (
        /* Hero Serto tile doubles as the single direct audio control (Spatial Contiguity) */
        <Pressable
          onPress={playMainAudio}
          disabled={!hasMainAudio}
          accessibilityRole={hasMainAudio ? "button" : "text"}
          accessibilityLabel={hasMainAudio ? `Beluister ${card.titleNl}` : `Letter ${card.titleNl}`}
          style={({ pressed }) => [
            styles.heroTile,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: pressed && hasMainAudio ? theme.primary : theme.border,
              transform: [{ scale: pressed && hasMainAudio ? 0.97 : 1 }],
            },
          ]}
        >
          <Text style={[styles.sertoHero, { color: theme.textPrimary }]}>
            {padSertoText(card.sertoMain)}
          </Text>
          {hasMainAudio && (
            <View style={[styles.tileAudioBadge, { backgroundColor: theme.primarySoft }]}>
              <Volume2 size={14} color={theme.primary} />
              <Text style={[styles.tileAudioText, { color: theme.primary }]}>Beluister</Text>
            </View>
          )}
        </Pressable>
      )}

      {/* Clear separation between primary sound and consistent Dutch letter name */}
      <View style={joiningModel ? styles.identityRowCompact : styles.identityRow}>
        <Text
          style={[joiningModel ? styles.soundCompact : styles.soundHero, { color: theme.primary }]}
        >
          {card.soundDisplay}
        </Text>
        <Text style={[styles.nameRow, { color: theme.textSecondary }]}>
          Naam:{" "}
          {card.acrophonicParts ? (
            <>
              <Text style={[styles.nameAcrophonic, { color: theme.primary }]}>
                {card.acrophonicParts.highlight}
              </Text>
              {card.acrophonicParts.rest}
            </>
          ) : (
            <Text style={[styles.nameStrong, { color: theme.textPrimary }]}>{card.titleNl}</Text>
          )}
        </Text>
      </View>

      {/* Concrete Dutch shape cue as calm plain text (omitted when contrastHint exists) */}
      {card.visualShapeCueNl && !card.contrastHint && (
        <Text style={[styles.shapeCueText, { color: theme.textSecondary }]}>
          {card.visualShapeCueNl}
        </Text>
      )}

      {/* Selective Dutch articulation cue ONLY when the sound differs from standard Dutch */}
      {card.phoneticMirrorNl && (
        <Text style={[styles.mirrorText, { color: theme.textSecondary }]}>
          {card.phoneticMirrorNl}
        </Text>
      )}

      {/* Compact single-border backward-only contrast strip for verified Serto twins */}
      {card.contrastHint && (
        <ContrastTwinCard
          currentSerto={card.sertoMain}
          currentNameNl={card.titleNl}
          currentSound={card.soundDisplay}
          hint={card.contrastHint}
        />
      )}

      {/* Lesson 4 ONLY: compact RTL position picker driving the central JoiningHeroPodium */}
      {joiningModel && (
        <View style={styles.formsSection}>
          <InteractiveJoiningPicker
            key={card.id}
            model={joiningModel}
            selectedIndex={safeJoiningIndex}
            visitedIndices={visitedJoiningIndices}
            onSelectIndex={onSelectJoiningIndex}
          />
        </View>
      )}

      {/* Subtle focus boundary for Lesson 1 starters */}
      {card.focusReminderNl && !card.forms && (
        <Text style={[styles.focusReminder, { color: theme.textMuted }]}>
          {card.focusReminderNl}
        </Text>
      )}

      {/* Lesson 4 & 5 ONLY: vertically stacked example word (never side-by-side RTL/LTR) */}
      {card.exampleWord && (
        <Pressable
          onPress={playExampleAudio}
          disabled={!hasExampleAudio}
          style={({ pressed }) => [
            styles.exampleBox,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed && hasExampleAudio ? 0.84 : 1,
            },
          ]}
        >
          <View style={styles.exampleCenter}>
            {Boolean(card.exampleWord.serto) && (
              <HighlightedSertoWord
                word={card.exampleWord.serto}
                highlight={card.exampleWord.highlightSerto}
                baseColor={theme.textPrimary}
                highlightColor={theme.primary}
              />
            )}
            <Text style={[styles.exampleLatin, { color: theme.textSecondary }]}>
              {card.exampleWord.latin}
              {card.exampleWord.translationNl ? ` (${card.exampleWord.translationNl})` : ""}
            </Text>
          </View>
          {hasExampleAudio && (
            <View style={[styles.exampleAudioIcon, { backgroundColor: theme.oliveSoft }]}>
              <Volume2 size={15} color={theme.olive} />
            </View>
          )}
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: "100%",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  heroTile: {
    width: 156,
    minHeight: 152,
    borderRadius: 28,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 14,
    paddingBottom: 12,
    paddingHorizontal: 14,
    gap: 6,
  },
  sertoHero: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 68,
    lineHeight: 96,
    paddingHorizontal: 14,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  tileAudioBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tileAudioText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
  identityRow: {
    alignItems: "center",
    marginTop: 14,
  },
  identityRowCompact: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 10,
    marginTop: 12,
  },
  soundHero: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 34,
    textAlign: "center",
  },
  soundCompact: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 28,
    textAlign: "center",
  },
  nameRow: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    marginTop: 4,
    textAlign: "center",
  },
  nameAcrophonic: {
    fontFamily: SURAYT_FONTS.latinBold,
  },
  nameStrong: {
    fontFamily: SURAYT_FONTS.latinBold,
  },
  shapeCueText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 12,
    maxWidth: 300,
  },
  mirrorText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 10,
    maxWidth: 310,
  },
  focusReminder: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    textAlign: "center",
    marginTop: 16,
  },
  formsSection: {
    width: "100%",
    marginTop: 16,
  },
  exampleBox: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 12,
    gap: 10,
  },
  exampleCenter: {
    flex: 1,
    alignItems: "center",
  },
  exampleSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 26,
    lineHeight: 40,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  exampleSertoMatch: {
    fontFamily: SURAYT_FONTS.sertoRegular,
  },
  exampleLatin: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    marginTop: 1,
    textAlign: "center",
  },
  exampleAudioIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
});
