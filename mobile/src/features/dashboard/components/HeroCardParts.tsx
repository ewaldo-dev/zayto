import React from "react";
import type { Href } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { ArrowRight, Lock, type LucideIcon } from "lucide-react-native";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import { LessonWithProgress } from "../../../core/db/repositories";
import { getShortLessonTitle } from "../../../engine/learningPathMeta";
import { ScriptLessonId } from "../../alphabet/engine/scriptCurriculum";
import type { ScriptRoundDefinition } from "../../alphabet/engine/scriptRounds";
import type { LessonRouteParams } from "../../lesson/model/lessonCompletionModel";
import { createHeroCardStyles, HERO_CTA_CUTOUT_FONT_SIZE, HERO_CTA_RADIUS } from "./heroCardStyles";
import { useReduceTransparency } from "../../../hooks/useReduceTransparency";
import { HeroCutoutFill } from "./HeroCutoutFill";

export interface DashboardHeroActionHandlers {
  onOpenLesson: (lessonId: string, params?: LessonRouteParams) => void;
  onOpenExam: (examKey: string) => void;
  onOpenReview: () => void;
  onOpenScriptLesson: (lessonId: ScriptLessonId, round?: ScriptRoundDefinition) => void;
  /** Opens the step that a card offers beside its main action. */
  onOpenStep: (href: Href) => void;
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
            variant="xl"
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
  /** White with see-through letters over the lava; `ink` is for reduced transparency. */
  cutout?: boolean;
}

/** The one primary action of a hero card. Visual only: the card around it is the button. */
export const HeroCta: React.FC<HeroCtaProps> = ({ label, fill, ink, icon: Icon, cutout }) => {
  const theme = useSuryoyeTheme();
  const styles = createHeroCardStyles(theme);
  const isReducedTransparency = useReduceTransparency();
  const isCutout = cutout === true && !isReducedTransparency;

  return (
    <View testID="hero-cta" style={[styles.heroCta, !isCutout && { backgroundColor: fill }]}>
      {isCutout && (
        <HeroCutoutFill
          label={label}
          color={fill}
          fontSize={HERO_CTA_CUTOUT_FONT_SIZE}
          radius={HERO_CTA_RADIUS}
        />
      )}
      {Icon && <Icon size={15} color={ink} />}
      <Text style={[styles.heroCtaText, isCutout ? styles.heroCtaCutoutText : { color: ink }]}>
        {label}
      </Text>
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
      label={`Of ga alvast verder met ${getShortLessonTitle(lesson.titleNl)}`}
      darkInk={darkInk}
      onPress={() => onOpenLesson(lesson.id)}
    />
  );
};
