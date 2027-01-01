import React, { useEffect, useState } from "react";
import { AccessibilityInfo, Platform, Pressable, Text, View } from "react-native";
import { ArrowRight, Lock, type LucideIcon } from "lucide-react-native";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import { LessonWithProgress } from "../../../core/db/repositories";
import { getShortLessonTitle } from "../../../engine/learningPathMeta";
import { ScriptLessonId } from "../../alphabet/engine/scriptCurriculum";
import type { LessonRouteParams } from "../../lesson/model/lessonCompletionModel";
import { createHeroCardStyles } from "./heroCardStyles";

export interface DashboardHeroActionHandlers {
  onOpenLesson: (lessonId: string, params?: LessonRouteParams) => void;
  onOpenExam: (examKey: string) => void;
  onOpenReview: () => void;
  onOpenScriptLesson: (lessonId: ScriptLessonId) => void;
  onOpenLearnPath: () => void;
  onExamExpired?: () => void;
}

interface HeroTitleBlockProps {
  titleNl: string;
  lesson: LessonWithProgress;
  ink: string;
}

/** Dutch title over the full width, with a large Serto title underneath. */
export const HeroTitleBlock: React.FC<HeroTitleBlockProps> = ({ titleNl, lesson, ink }) => {
  const theme = useSuryoyeTheme();
  const styles = createHeroCardStyles(theme);
  const scriptMode = useAppStore((s) => s.scriptMode);
  const serto = cleanSertoDisplay(lesson.titleSuraytSerto);
  const latin = cleanLatinDisplay(lesson.titleSuraytLat);
  const showSerto = scriptMode !== "latin_only" && Boolean(serto);
  // Without Serto the Latin stays, so the subtitle is never empty.
  const showLatin = (scriptMode !== "serto_only" || !showSerto) && Boolean(latin);

  return (
    <View>
      <Text style={styles.heroMainTitle}>{titleNl}</Text>
      <View testID="hero-surayt" style={styles.heroSuraytRow}>
        {showSerto && (
          <DualScriptText
            serto={serto}
            variant="hero"
            color={ink}
            align="left"
            style={styles.heroSerto}
            forceMode="serto_only"
            cleanAnnotations={false}
          />
        )}
        {showLatin && (
          <DualScriptText
            latin={latin}
            variant="lg"
            color={ink}
            forceMode="latin_only"
            cleanAnnotations={false}
          />
        )}
      </View>
    </View>
  );
};

interface HeroCtaProps {
  label: string;
  fill: string;
  ink: string;
  icon?: LucideIcon;
  /** White veil over the lava; `fill` and `ink` are the solid fallback for reduced transparency. */
  veil?: boolean;
}

/** iOS only: Android and web have no such setting, and a failed read counts as off. */
export function useReduceTransparency(): boolean {
  const [isReduced, setIsReduced] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "ios") return;
    let isMounted = true;
    AccessibilityInfo.isReduceTransparencyEnabled?.()
      ?.then((value) => {
        if (isMounted) setIsReduced(value === true);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener?.(
      "reduceTransparencyChanged",
      (value) => setIsReduced(value === true)
    );
    return () => {
      isMounted = false;
      subscription?.remove?.();
    };
  }, []);

  return isReduced;
}

/** The one primary action of a hero card. Visual only: the card around it is the button. */
export const HeroCta: React.FC<HeroCtaProps> = ({ label, fill, ink, icon: Icon, veil }) => {
  const theme = useSuryoyeTheme();
  const styles = createHeroCardStyles(theme);
  const isReducedTransparency = useReduceTransparency();
  const isVeil = veil === true && !isReducedTransparency;
  const color = isVeil ? theme.onSolid : ink;

  return (
    <View
      testID="hero-cta"
      style={[styles.heroCta, isVeil ? styles.heroCtaVeil : { backgroundColor: fill }]}
    >
      {Icon && <Icon size={15} color={color} />}
      <Text style={[styles.heroCtaText, isVeil && styles.heroCtaVeilText, { color }]}>{label}</Text>
    </View>
  );
};

interface HeroSecondaryRowProps {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  /** For cards with a light fill, such as saffron. */
  darkInk?: boolean;
}

/**
 * The quiet second action at the bottom of a hero card. It stays local because no shared button
 * carries the `on*` inks that text needs on a solid fill.
 */
export const HeroSecondaryRow: React.FC<HeroSecondaryRowProps> = ({
  label,
  onPress,
  icon: Icon,
  darkInk = false,
}) => {
  const theme = useSuryoyeTheme();
  const styles = createHeroCardStyles(theme);
  const mutedInk = darkInk ? theme.onSaffronMuted : theme.onSolidMuted;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      hitSlop={{ top: 8, bottom: 8 }}
      style={({ pressed }) => [
        styles.secondaryEscapeRow,
        darkInk ? styles.secondaryEscapeInkBorder : styles.secondaryEscapeSolidBorder,
        { opacity: pressed ? 0.72 : 1 },
      ]}
    >
      <View style={styles.kickerRow}>
        {Icon && <Icon size={12} color={mutedInk} />}
        <Text style={[styles.secondaryEscapeText, { color: mutedInk }]}>{label}</Text>
      </View>
      <ArrowRight size={13} color={darkInk ? theme.onSaffron : theme.onSolid} />
    </Pressable>
  );
};

interface HeroSecondaryLessonLinkProps {
  lesson: LessonWithProgress | null;
  darkInk?: boolean;
  lockNoteNl?: string | null;
  onOpenLesson: (lessonId: string, params?: LessonRouteParams) => void;
}

export const HeroSecondaryLessonLink: React.FC<HeroSecondaryLessonLinkProps> = ({
  lesson,
  darkInk = false,
  lockNoteNl = null,
  onOpenLesson,
}) => {
  const theme = useSuryoyeTheme();
  const styles = createHeroCardStyles(theme);
  const borderStyle = darkInk ? styles.secondaryEscapeInkBorder : styles.secondaryEscapeSolidBorder;

  if (!lesson) {
    if (!lockNoteNl) return null;
    return (
      <View style={[styles.secondaryEscapeRow, borderStyle]}>
        <View style={styles.kickerRow}>
          <Lock size={12} color={darkInk ? theme.onSaffron : theme.onSolidMuted} />
          <Text
            style={[
              styles.secondaryEscapeText,
              { color: darkInk ? theme.onSaffronMuted : theme.onSolidMuted },
            ]}
          >
            {lockNoteNl}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <HeroSecondaryRow
      label={`Of ga alvast verder met ${getShortLessonTitle(lesson.orderIndex, lesson.titleNl)}`}
      darkInk={darkInk}
      onPress={() => onOpenLesson(lesson.id)}
    />
  );
};
