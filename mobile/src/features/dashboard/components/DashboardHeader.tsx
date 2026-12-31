import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "expo-router";
import { Check, Flame, Settings } from "lucide-react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { LevelBadge, PILL_ICON_SIZE, Pill, PressableScale, resolvePillColors } from "@suryoye-ui";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import { formatStreakAccessibilityNl } from "../../../core/progress/dayStatusModel";
import { getLevelProgress } from "../../../engine/levels";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

function getTimeBasedSuraytGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) {
    return {
      serto: "ܒܪܺܝܟ݂ ܨܰܦܪܐ",
      latin: "Brix ṣafro",
      nl: "Goedemorgen",
    };
  }
  if (hour >= 18 || hour < 5) {
    return {
      serto: "ܒܪܺܝܟ݂ ܪܰܡܫܐ",
      latin: "Brix ramšo",
      nl: "Goedenavond",
    };
  }
  return {
    serto: "ܫܠܳܡܐ ܥܰܠܽܘܟ݂",
    latin: "Šlomo ʻalux",
    nl: "Welkom terug",
  };
}

const PULSE_STEP = { duration: 120, easing: Easing.out(Easing.cubic) };

/**
 * One pulse of the streak pill when today starts to count. That happens during a session, and the
 * way back can open a new Start screen, so the store remembers what the learner saw last.
 */
function useStreakPulse(practicedToday: boolean) {
  const isFocused = useIsFocused();
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (!isFocused) return;
    const { streakShownActive, setStreakShownActive } = useAppStore.getState();
    if (practicedToday && streakShownActive === false && !reducedMotion) {
      scale.set(withSequence(withTiming(1.12, PULSE_STEP), withTiming(1, PULSE_STEP)));
    }
    setStreakShownActive(practicedToday);
  }, [isFocused, practicedToday, reducedMotion, scale]);

  return useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
}

interface DashboardHeaderProps {
  totalXp: number;
  currentStreak: number;
  practicedToday: boolean;
  latinOnlyGreeting: boolean;
  onOpenSettings: () => void;
}

/** Surayt greeting with the settings button and the streak and level pills. */
export function DashboardHeader({
  totalXp,
  currentStreak,
  practicedToday,
  latinOnlyGreeting,
  onOpenSettings,
}: DashboardHeaderProps) {
  const theme = useSuryoyeTheme();
  const levelProg = getLevelProgress(totalXp);
  const greeting = getTimeBasedSuraytGreeting();
  const pulseStyle = useStreakPulse(practicedToday);
  const tone = practicedToday ? "olive" : "gold";
  const colors = resolvePillColors(tone, theme);

  return (
    <View style={styles.heroHeader}>
      <Text style={[styles.greetingNl, { color: theme.textMuted }]}>
        {greeting.nl.toUpperCase()}
      </Text>

      <PressableScale
        onPress={onOpenSettings}
        accessibilityRole="button"
        accessibilityLabel="Instellingen"
        style={styles.settingsBtn}
      >
        <Settings size={21} color={theme.textSecondary} />
      </PressableScale>

      <View style={styles.greetingRow}>
        <View style={styles.greetingWrap}>
          <DualScriptText
            serto={greeting.serto}
            latin={greeting.latin}
            variant="xl"
            bold
            forceMode={latinOnlyGreeting ? "latin_only" : undefined}
          />
        </View>

        <View style={styles.headerPills}>
          <Animated.View style={pulseStyle}>
            <Pill
              label={`${currentStreak}`}
              tone={tone}
              size="md"
              accessibilityLabel={formatStreakAccessibilityNl({
                practicedToday,
                currentStreak,
              })}
              leadingIcon={
                <Flame
                  size={PILL_ICON_SIZE.md}
                  color={colors.text}
                  fill={tone === "olive" ? theme.olive : colors.text}
                />
              }
              trailingIcon={
                practicedToday ? <Check size={PILL_ICON_SIZE.md} color={colors.text} /> : undefined
              }
            />
          </Animated.View>

          <Pill
            label={`Niv. ${levelProg.level}`}
            tone="elevated"
            size="md"
            accessibilityLabel={`Niveau ${levelProg.level}`}
            leadingIcon={<LevelBadge tier={levelProg.tier} size={20} />}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  settingsBtn: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
  },
  heroHeader: {
    marginBottom: 8,
  },
  greetingRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  greetingWrap: {
    flex: 1,
    minWidth: 0,
  },
  greetingNl: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.1,
    // The whole width up to the settings button, so a long greeting never breaks inside a word.
    marginRight: 54,
  },
  headerPills: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    flexShrink: 0,
    gap: 8,
    // Below the settings button, which starts at the top of the greeting.
    marginTop: 37,
  },
});
