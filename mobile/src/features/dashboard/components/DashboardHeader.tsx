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
import { LevelBadge, PressableScale } from "@suryoye-ui";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import { formatStreakAccessibilityNl } from "../../../core/progress/dayStatusModel";
import { getLevelProgress } from "../../../engine/levels";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { TABULAR_NUMS } from "../../../theme/tokens";
import { SURAYT_FONTS } from "../../../theme/typography";

/** Lowercases only the first character so proper nouns retain their capitalization. */
export function lowerFirst(text: string): string {
  if (!text) return text;
  return text[0].toLowerCase() + text.slice(1);
}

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
 * One pulse of the streak indicator when today starts to count. That happens during a session,
 * and the way back can open a new Start screen, so the store remembers what the learner saw last.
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

/** Top utility bar (frameless streak, level, settings) above a full-width Surayt greeting. */
export function DashboardHeader({
  totalXp,
  currentStreak,
  practicedToday,
  latinOnlyGreeting,
  onOpenSettings,
}: DashboardHeaderProps) {
  const theme = useSuryoyeTheme();
  const storeScriptMode = useAppStore((s) => s.scriptMode);
  const activeMode = latinOnlyGreeting ? "latin_only" : storeScriptMode;
  const levelProg = getLevelProgress(totalXp);
  const greeting = getTimeBasedSuraytGreeting();
  const pulseStyle = useStreakPulse(practicedToday);

  const streakColor = practicedToday ? theme.oliveText : theme.saffronText;
  const flameFill = practicedToday
    ? theme.oliveText
    : currentStreak > 0
      ? theme.saffronText
      : "none";

  return (
    <View style={styles.heroHeader}>
      <View testID="dashboard-top-bar" style={styles.topBar}>
        <View testID="dashboard-status-row" style={styles.statusRow}>
          <Animated.View style={pulseStyle}>
            <View
              style={styles.statusItem}
              accessible
              accessibilityLabel={formatStreakAccessibilityNl({
                practicedToday,
                currentStreak,
              })}
            >
              <Flame size={16} color={streakColor} fill={flameFill} />
              <Text style={[styles.statusText, { color: streakColor }]}>{currentStreak}</Text>
              {practicedToday ? <Check size={15} color={streakColor} /> : null}
            </View>
          </Animated.View>

          <View
            style={styles.statusItem}
            accessible
            accessibilityLabel={`Niveau ${levelProg.level}`}
          >
            <LevelBadge tier={levelProg.tier} size={20} />
            <Text style={[styles.statusText, { color: theme.textSecondary }]}>
              {`Niv.\u00A0${levelProg.level}`}
            </Text>
          </View>
        </View>

        <PressableScale
          onPress={onOpenSettings}
          accessibilityRole="button"
          accessibilityLabel="Instellingen"
          style={styles.settingsBtn}
        >
          <Settings size={21} color={theme.textSecondary} />
        </PressableScale>
      </View>

      <View
        style={styles.greetingBlock}
        accessible
        accessibilityRole="header"
        accessibilityLabel={`${greeting.latin}, ${greeting.nl}`}
      >
        {activeMode === "latin_only" ? (
          <>
            <DualScriptText
              latin={greeting.latin}
              variant="xl"
              bold
              forceMode="latin_only"
              align="left"
            />
            <Text style={[styles.nlStacked, { color: theme.textSecondary }]}>{greeting.nl}</Text>
          </>
        ) : (
          <>
            <DualScriptText
              serto={greeting.serto}
              variant="xl"
              forceMode="serto_only"
              align="left"
              style={styles.sertoHeading}
            />
            {activeMode === "dual" ? (
              <Text
                testID="dashboard-greeting-subtitle"
                style={[styles.subtitleDual, { color: theme.textSecondary }]}
              >
                {greeting.latin}{" "}
                <Text style={[styles.nlInline, { color: theme.textMuted }]}>
                  ({lowerFirst(greeting.nl)})
                </Text>
              </Text>
            ) : (
              <Text style={[styles.nlStacked, { color: theme.textSecondary }]}>{greeting.nl}</Text>
            )}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heroHeader: {
    marginBottom: 12,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
    marginTop: -6,
  },
  statusRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    alignContent: "center",
    minHeight: 44,
    flex: 1,
    minWidth: 0,
    columnGap: 16,
    rowGap: 6,
  },
  statusItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  statusText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
    fontVariant: [...TABULAR_NUMS],
  },
  settingsBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    // Compensates the (44 - 21) / 2 inner hit padding so the gear aligns with the hero card edge.
    marginRight: -11,
  },
  greetingBlock: {
    marginTop: -4,
  },
  sertoHeading: {
    width: "100%",
    textAlign: "left",
  },
  subtitleDual: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
  },
  nlInline: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 20,
  },
  nlStacked: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
  },
});
