import React from "react";
import { useIsFocused } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { GlassRim, LavaBackground } from "@suryoye-ui";
import { describeCourseStep } from "../../../engine/courseStepRoute";
import type { LearningNextAction } from "../../../engine/learningProgress";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText } from "../../../theme/typography";
import type { ScriptRoundDefinition } from "../../alphabet/engine/scriptRounds";
import { describeRound } from "../../alphabet/engine/scriptRoundTexts";
import type { RoundSign } from "../../alphabet/model/roundSigns";
import { type DashboardHeroActionHandlers, HeroCta, HeroSecondaryRow } from "./HeroCardParts";
import { createHeroCardStyles, HERO_CARD_RADIUS } from "./heroCardStyles";

interface LetterRoundHeroCardProps extends Pick<
  DashboardHeroActionHandlers,
  "onOpenScriptLesson" | "onOpenStep"
> {
  round: ScriptRoundDefinition;
  signs: readonly RoundSign[];
  /** What the learner can do instead, when words and letters take turns. */
  alternative?: LearningNextAction;
}

/** A short letter round as the main step, with the words one tap away. */
export const LetterRoundHeroCard: React.FC<LetterRoundHeroCardProps> = ({
  round,
  signs,
  alternative,
  onOpenScriptLesson,
  onOpenStep,
}) => {
  const theme = useSuryoyeTheme();
  const isFocused = useIsFocused();
  const styles = createHeroCardStyles(theme);
  const { titleNl, startNl } = describeRound(round);
  const step = alternative ? describeCourseStep(alternative) : null;

  return (
    <View style={[styles.heroCard, { backgroundColor: theme.primary, shadowColor: theme.primary }]}>
      <LavaBackground radius={HERO_CARD_RADIUS} animated={isFocused} />
      <GlassRim radius={HERO_CARD_RADIUS} />
      <Pressable
        onPress={() => onOpenScriptLesson(round.lessonId, round)}
        accessibilityRole="button"
        accessibilityLabel={`${titleNl}: ${signs.map((sign) => sign.soundDisplay).join(", ")}. ${startNl}`}
        style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}
      >
        <Text style={styles.heroMainTitle}>{titleNl}</Text>
        <View style={styles.scriptTilesRow}>
          {signs.map((sign) => (
            <View key={sign.id} style={styles.scriptPreviewTile}>
              <Text style={styles.letterRoundGlyph}>{padSertoText(sign.sertoMain)}</Text>
              <Text style={styles.letterRoundSound}>{sign.soundDisplay}</Text>
            </View>
          ))}
        </View>
        <HeroCta
          label={startNl}
          cutout
          // contrast-allow: white-pill
          fill={theme.onPrimary}
          // contrast-allow: white-pill
          ink={theme.heroLavaDeep}
        />
      </Pressable>

      {step && (
        <HeroSecondaryRow
          label={alternative?.kind === "lesson" ? "Liever woorden" : step.labelNl}
          onPress={() => onOpenStep(step.href)}
        />
      )}
    </View>
  );
};
