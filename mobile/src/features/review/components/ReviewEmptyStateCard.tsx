import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  PenLine,
  Volume2,
} from "lucide-react-native";
import { SurfaceCard, SuryoyeButton, Pill, PILL_ICON_SIZE, resolvePillColors } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { TAB_ICONS } from "../../../theme/navigationIcons";
import { ReviewEmptyCopy } from "../reviewLobbyModel";
import { ReviewStatusCard } from "./ReviewStatusCard";

interface ReviewEmptyStateCardProps {
  copy: ReviewEmptyCopy;
  compact?: boolean;
  onGoToLearnPath: () => void;
}

const PRACTICE_PILLARS = [
  { key: "reading", label: "Lezen", Icon: BookOpen },
  { key: "listening", label: "Luisteren", Icon: Volume2 },
  { key: "production", label: "Schrijven", Icon: PenLine },
] as const;

const HOW_IT_WORKS_ITEMS = [
  {
    key: "learn",
    title: "Leerpad",
    description: "nieuwe lessen volgen en woorden vrijspelen.",
    Icon: TAB_ICONS.learn,
  },
  {
    key: "review",
    title: "Oefenen",
    description: "geleerde woorden op het juiste moment herhalen.",
    Icon: TAB_ICONS.review,
  },
  {
    key: "dictionary",
    title: "Naslag",
    description: "het woordenboek, alfabet en verhalen gebruiken als naslagwerk.",
    Icon: TAB_ICONS.dictionary,
  },
] as const;

/**
 * Beginner empty state for the Practice (Oefenen) tab.
 * Explains how review works, previews the three skill pillars, and directs
 * the learner to the Learning Path without cluttering the screen.
 */
export function ReviewEmptyStateCard({
  copy,
  compact = false,
  onGoToLearnPath,
}: ReviewEmptyStateCardProps) {
  const theme = useSuryoyeTheme();
  const neutralColors = resolvePillColors("neutral", theme);
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  const handleToggleHowItWorks = () => {
    triggerSelectionHaptic();
    setShowHowItWorks((prev) => !prev);
  };

  return (
    <ReviewStatusCard
      testID="review-empty-card"
      Icon={TAB_ICONS.review}
      title={copy.title}
      body={copy.body}
      compact={compact}
    >
      <View style={[styles.pillarRow, compact && styles.pillarRowCompact]}>
        {PRACTICE_PILLARS.map(({ key, label, Icon }) => (
          <Pill
            key={key}
            size="sm"
            tone="neutral"
            bordered
            label={label}
            leadingIcon={<Icon size={PILL_ICON_SIZE.sm} color={neutralColors.text} />}
          />
        ))}
      </View>

      <Text
        style={[styles.unlockHint, compact && styles.unlockHintCompact, { color: theme.textMuted }]}
      >
        {copy.unlockHint}
      </Text>

      <SuryoyeButton
        label={copy.ctaLabel}
        variant="primary"
        trailingIcon={<ArrowRight size={16} color={theme.onPrimary} />}
        accessibilityLabel={copy.ctaLabel}
        onPress={onGoToLearnPath}
        style={styles.fullWidthBtn}
      />

      <Pressable
        onPress={handleToggleHowItWorks}
        accessibilityRole="button"
        accessibilityState={{ expanded: showHowItWorks }}
        style={({ pressed }) => [styles.howToggleBtn, { opacity: pressed ? 0.7 : 1 }]}
      >
        <Text style={[styles.howToggleText, { color: theme.textSecondary }]}>
          Hoe werkt Oefenen?
        </Text>
        {showHowItWorks ? (
          <ChevronUp size={15} color={theme.textSecondary} />
        ) : (
          <ChevronDown size={15} color={theme.textSecondary} />
        )}
      </Pressable>

      {showHowItWorks && (
        <SurfaceCard tone="surface" padding="sm" style={styles.howPanel}>
          {HOW_IT_WORKS_ITEMS.map(({ key, title, description, Icon }) => (
            <View key={key} style={styles.howRow}>
              <Icon size={14} color={theme.primaryText} style={styles.howRowIcon} />
              <Text style={[styles.howRowText, { color: theme.textSecondary }]}>
                <Text style={[styles.howRowBold, { color: theme.textPrimary }]}>{title}: </Text>
                {description}
              </Text>
            </View>
          ))}
        </SurfaceCard>
      )}
    </ReviewStatusCard>
  );
}

const styles = StyleSheet.create({
  pillarRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginBottom: 16,
  },
  pillarRowCompact: {
    marginBottom: 12,
  },
  unlockHint: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginBottom: 18,
    paddingHorizontal: 4,
  },
  unlockHintCompact: {
    marginBottom: 12,
  },
  fullWidthBtn: {
    width: "100%",
  },
  howToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    minHeight: 44,
    marginTop: 8,
    paddingHorizontal: 8,
  },
  howToggleText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  howPanel: {
    width: "100%",
    marginTop: 8,
    gap: 8,
  },
  howRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  howRowIcon: {
    marginTop: 2,
    flexShrink: 0,
  },
  howRowText: {
    flex: 1,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 18,
  },
  howRowBold: {
    fontFamily: SURAYT_FONTS.latinBold,
  },
});
