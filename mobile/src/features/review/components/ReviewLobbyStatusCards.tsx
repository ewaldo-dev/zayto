import { Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowRight, CheckCircle2, Layers, type LucideIcon, RotateCcw } from "lucide-react-native";
import { Pill, SuryoyeButton } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { RADII, SPACING } from "../../../theme/tokens";
import { formatDueCountsNl } from "../model/reviewDueModel";
import { ReviewStatusCard } from "./ReviewStatusCard";

interface ReviewDueHeroCardProps {
  wordDueCount: number;
  scriptDueCount: number;
  paradigmDueCount?: number;
  plannedWordCount: number;
  plannedScriptCount: number;
  plannedParadigmCount?: number;
  heroBody: string;
  compact: boolean;
  onStartDue: () => void;
}

/**
 * Primary olive hero card shown on the Oefenen lobby when SRS items are due.
 */
export function ReviewDueHeroCard({
  wordDueCount,
  scriptDueCount,
  paradigmDueCount = 0,
  plannedWordCount,
  plannedScriptCount,
  plannedParadigmCount = 0,
  heroBody,
  compact,
  onStartDue,
}: ReviewDueHeroCardProps) {
  const theme = useSuryoyeTheme();

  return (
    <View
      testID="review-hero-card"
      style={[
        styles.heroCard,
        compact && styles.heroCardCompact,
        { backgroundColor: theme.olive, shadowColor: theme.olive },
      ]}
    >
      <View style={styles.heroTopRow}>
        <View style={styles.kickerRow}>
          <Layers size={14} color={theme.onOlive} />
          <Text style={[styles.heroKicker, { color: theme.onSolidMuted }]}>
            KLAAR VOOR HERHALING
          </Text>
        </View>
        <Pill
          label={`${formatDueCountsNl(wordDueCount, scriptDueCount, paradigmDueCount)} open`}
          tone="solidTranslucent"
          style={styles.heroPill}
        />
      </View>

      <Text style={[styles.heroTitle, { color: theme.onSolid }]}>
        {formatDueCountsNl(plannedWordCount, plannedScriptCount, plannedParadigmCount)} oefenen
      </Text>
      <Text style={[styles.heroBody, { color: theme.onSolidMuted }]}>{heroBody}</Text>

      <Pressable
        accessibilityRole="button"
        onPress={onStartDue}
        style={({ pressed }) => [
          styles.heroCtaBtn,
          compact && styles.btnCompact,
          { backgroundColor: theme.onSolid, opacity: pressed ? 0.92 : 1 },
        ]}
      >
        {/* contrast-allow: white-pill */}
        <Text style={[styles.heroCtaText, { color: theme.olive }]}>Start oefening</Text>
        {/* contrast-allow: white-pill */}
        <ArrowRight size={16} color={theme.olive} style={styles.btnIcon} />
      </Pressable>
    </View>
  );
}

interface ReviewCaughtUpCardProps {
  caughtUpBody: string;
  learnedCount: number;
  earlyRoundSize: number;
  compact: boolean;
  onStartEarly: () => void;
  /** Takes the place of an early round when there are no learned words yet. */
  otherAction: { label: string; icon: LucideIcon; onPress: () => void };
}

/**
 * Status card shown when the learner has finished all due SRS reviews for today.
 */
export function ReviewCaughtUpCard({
  caughtUpBody,
  learnedCount,
  earlyRoundSize,
  compact,
  onStartEarly,
  otherAction,
}: ReviewCaughtUpCardProps) {
  const theme = useSuryoyeTheme();

  return (
    <ReviewStatusCard
      testID="review-caught-up-card"
      Icon={CheckCircle2}
      tone="olive"
      title="Helemaal bijgewerkt voor vandaag"
      body={caughtUpBody}
      compact={compact}
    >
      {learnedCount > 0 ? (
        <View style={styles.earlyActionWrap}>
          <SuryoyeButton
            testID="review-early-btn"
            label="Vroeg herhalen"
            variant="growth"
            icon={RotateCcw}
            onPress={onStartEarly}
            style={[styles.fullWidthBtn, compact && styles.btnCompact]}
          />
          <Text testID="review-early-meta" style={[styles.btnMeta, { color: theme.textMuted }]}>
            Korte ronde van {earlyRoundSize} {earlyRoundSize === 1 ? "woord" : "woorden"}
          </Text>
        </View>
      ) : (
        <SuryoyeButton
          testID="review-other-btn"
          label={otherAction.label}
          variant="growth"
          haptic="impact"
          icon={otherAction.icon}
          onPress={otherAction.onPress}
          style={[styles.fullWidthBtn, compact && styles.btnCompact]}
        />
      )}
    </ReviewStatusCard>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: RADII.card,
    padding: 20,
    marginBottom: SPACING.cardGap,
    elevation: 4,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  heroCardCompact: {
    padding: 16,
  },
  heroTopRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    columnGap: 8,
    rowGap: 6,
  },
  kickerRow: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1, minWidth: 0 },
  heroKicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 1.1,
    flexShrink: 1,
  },
  heroPill: {
    flexShrink: 0,
  },
  heroTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 22, marginBottom: 6 },
  heroBody: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 18,
  },
  heroCtaBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 14,
    gap: 8,
  },
  heroCtaText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    flexShrink: 1,
    textAlign: "center",
  },
  earlyActionWrap: {
    width: "100%",
    alignItems: "center",
  },
  fullWidthBtn: {
    width: "100%",
  },
  btnMeta: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 16,
    textAlign: "center",
    marginTop: 8,
  },
  btnCompact: {
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  btnIcon: {
    flexShrink: 0,
  },
});
