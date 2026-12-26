import { Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowRight, CheckCircle2, Layers, RotateCcw } from "lucide-react-native";
import { Pill } from "../../../components/suryoye-ui/Pill";
import { SuryoyeButton } from "../../../components/suryoye-ui/SuryoyeButton";
import { useSuryoyeTheme } from "../../../theme/colors";
import { CARD_SHADOW, RADII, SPACING } from "../../../theme/tokens";
import { formatDueCountsNl } from "../model/reviewDueModel";
export { ReviewEmptyStateCard } from "./ReviewEmptyStateCard";

interface ReviewDueHeroCardProps {
  wordDueCount: number;
  scriptDueCount: number;
  plannedWordCount: number;
  plannedScriptCount: number;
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
  plannedWordCount,
  plannedScriptCount,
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
          label={`${formatDueCountsNl(wordDueCount, scriptDueCount)} open`}
          tone="solidTranslucent"
          style={styles.heroPill}
        />
      </View>

      <Text style={[styles.heroTitle, { color: theme.onSolid }]}>
        {formatDueCountsNl(plannedWordCount, plannedScriptCount)} oefenen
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
  onPracticeAlphabet: () => void;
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
  onPracticeAlphabet,
}: ReviewCaughtUpCardProps) {
  const theme = useSuryoyeTheme();

  return (
    <View
      testID="review-caught-up-card"
      style={[
        styles.card,
        compact && styles.cardCompact,
        { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
      ]}
    >
      <View
        style={[
          styles.iconCircle,
          compact && styles.iconCircleCompact,
          { backgroundColor: theme.oliveSoft },
        ]}
      >
        <CheckCircle2 size={compact ? 26 : 30} color={theme.oliveText} />
      </View>
      <Text
        style={[styles.cardTitle, compact && styles.cardTitleCompact, { color: theme.textPrimary }]}
      >
        Helemaal bijgewerkt voor vandaag
      </Text>
      <Text
        style={[styles.cardBody, compact && styles.cardBodyCompact, { color: theme.textSecondary }]}
      >
        {caughtUpBody}
      </Text>

      {learnedCount > 0 ? (
        <View style={styles.earlyActionWrap}>
          <SuryoyeButton
            testID="review-early-btn"
            label="Vroeg herhalen"
            variant="growth"
            icon={<RotateCcw size={16} color={theme.onOlive} style={styles.btnIcon} />}
            onPress={onStartEarly}
            style={[styles.fullWidthBtn, compact && styles.btnCompact]}
          />
          <Text testID="review-early-meta" style={[styles.btnMeta, { color: theme.textMuted }]}>
            Korte ronde van {earlyRoundSize} {earlyRoundSize === 1 ? "woord" : "woorden"}
          </Text>
        </View>
      ) : (
        <SuryoyeButton
          testID="review-alphabet-btn"
          label="Alfabet oefenen"
          variant="growth"
          haptic="impact"
          icon={<RotateCcw size={16} color={theme.onOlive} style={styles.btnIcon} />}
          onPress={onPracticeAlphabet}
          style={[styles.fullWidthBtn, compact && styles.btnCompact]}
        />
      )}
    </View>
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
    fontFamily: "NotoSans-Bold",
    fontSize: 11,
    letterSpacing: 1.1,
    flexShrink: 1,
  },
  heroPill: {
    flexShrink: 0,
  },
  heroTitle: { fontFamily: "NotoSans-Bold", fontSize: 22, marginBottom: 6 },
  heroBody: {
    fontFamily: "NotoSans-Regular",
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
    fontFamily: "NotoSans-Bold",
    fontSize: 15,
    flexShrink: 1,
    textAlign: "center",
  },
  card: {
    ...CARD_SHADOW,
    borderRadius: RADII.card,
    borderWidth: 1,
    padding: 22,
    alignItems: "center",
    marginBottom: SPACING.cardGap,
  },
  cardCompact: {
    padding: 16,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  iconCircleCompact: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginBottom: 10,
  },
  cardTitle: {
    fontFamily: "NotoSans-Bold",
    fontSize: 19,
    textAlign: "center",
    marginBottom: 8,
  },
  cardTitleCompact: {
    fontSize: 18,
    marginBottom: 6,
  },
  cardBody: {
    fontFamily: "NotoSans-Regular",
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    marginBottom: 20,
  },
  cardBodyCompact: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  earlyActionWrap: {
    width: "100%",
    alignItems: "center",
  },
  fullWidthBtn: {
    width: "100%",
  },
  btnMeta: {
    fontFamily: "NotoSans-Regular",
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
