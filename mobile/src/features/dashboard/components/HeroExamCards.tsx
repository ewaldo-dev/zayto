import React, { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { AlertTriangle, ArrowRight, Clock } from "lucide-react-native";
import { Pill } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { formatClockDuration } from "../../../engine/timeFormat";
import { LearningNextAction } from "../../../engine/learningProgress";
import { DashboardHeroActionHandlers } from "./HeroCardParts";
import { createHeroCardStyles } from "./heroCardStyles";

type ResumeExamAction = Extract<LearningNextAction, { kind: "resume_exam" }>;
type ExpiredExamAction = Extract<LearningNextAction, { kind: "expired_exam" }>;

interface ResumeExamHeroCardProps extends DashboardHeroActionHandlers {
  action: ResumeExamAction;
}

export const ResumeExamHeroCard: React.FC<ResumeExamHeroCardProps> = ({
  action,
  onOpenExam,
  onExamExpired,
}) => {
  const theme = useSuryoyeTheme();
  const styles = createHeroCardStyles(theme);
  const [tickNowMs, setTickNowMs] = useState<number | null>(null);
  const notifiedExpiryRef = useRef<string | null>(null);
  const deadlineMs = action.session.startedAt + action.session.timeLimitSec * 1000;
  const remainingSec =
    tickNowMs === null
      ? action.remainingSec
      : Math.max(0, Math.ceil((deadlineMs - tickNowMs) / 1000));

  useEffect(() => {
    notifiedExpiryRef.current = null;
    const timer = setInterval(() => {
      const now = Date.now();
      setTickNowMs(now);
      if (now >= deadlineMs && notifiedExpiryRef.current !== action.session.examKey) {
        notifiedExpiryRef.current = action.session.examKey;
        onExamExpired?.();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [action.session.examKey, deadlineMs, onExamExpired]);

  return (
    <View style={[styles.heroCard, { backgroundColor: theme.error, shadowColor: theme.error }]}>
      <Pressable
        onPress={() => onOpenExam(action.session.examKey)}
        accessibilityRole="button"
        style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}
      >
        <View style={styles.heroTopRow}>
          <View style={styles.kickerRow}>
            <Clock size={13} color={theme.onError} />
            <Text style={styles.heroKicker}>TOETS LOOPT</Text>
          </View>
          <Pill
            tone="solidTranslucent"
            size="xs"
            label={`${formatClockDuration(remainingSec)} over`}
          />
        </View>

        <Text style={styles.heroMainTitle}>{action.titleNl}</Text>
        <Text style={styles.heroSubText}>
          {action.subtitleNl} (vraag {action.session.currentIndex + 1} van{" "}
          {action.session.totalQuestions})
        </Text>

        <View style={styles.heroFooterRow}>
          <Text style={styles.heroHint}>De klok loopt door</Text>
          <View style={[styles.heroCtaBtn, { backgroundColor: theme.onError }]}>
            {/* contrast-allow: white-pill */}
            <Text style={[styles.heroCtaText, { color: theme.error }]}>Hervat toets</Text>
            {/* contrast-allow: white-pill */}
            <ArrowRight size={15} color={theme.error} />
          </View>
        </View>
      </Pressable>
    </View>
  );
};

interface ExpiredExamHeroCardProps extends DashboardHeroActionHandlers {
  action: ExpiredExamAction;
}

export const ExpiredExamHeroCard: React.FC<ExpiredExamHeroCardProps> = ({ action, onOpenExam }) => {
  const theme = useSuryoyeTheme();
  const styles = createHeroCardStyles(theme);
  return (
    <View
      style={[
        styles.heroCard,
        { backgroundColor: theme.terracotta, shadowColor: theme.terracotta },
      ]}
    >
      <Pressable
        onPress={() => onOpenExam(action.session.examKey)}
        accessibilityRole="button"
        style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}
      >
        <View style={styles.heroTopRow}>
          <View style={styles.kickerRow}>
            <AlertTriangle size={13} color={theme.onTerracotta} />
            <Text style={styles.heroKicker}>TOETS VERLOPEN</Text>
          </View>
        </View>

        <Text style={styles.heroMainTitle}>{action.titleNl}</Text>
        <Text style={styles.heroSubText}>
          De tijd is verlopen. Bekijk je uitslag en aandachtspunten.
        </Text>

        <View style={styles.heroFooterRow}>
          <Text style={styles.heroHint}>{action.subtitleNl}</Text>
          <View style={[styles.heroCtaBtn, { backgroundColor: theme.onTerracotta }]}>
            <Text
              // contrast-allow: white-pill
              style={[styles.heroCtaText, { color: theme.terracotta }]}
            >
              Bekijk uitslag
            </Text>
            {/* contrast-allow: white-pill */}
            <ArrowRight size={15} color={theme.terracotta} />
          </View>
        </View>
      </Pressable>
    </View>
  );
};
