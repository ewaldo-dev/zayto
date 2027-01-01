import { useEffect, useRef, useState } from "react";
import { LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "expo-router";
import { Flame } from "lucide-react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { LevelBadge, SettingsGearButton } from "@suryoye-ui";
import { ScriptSplitRow } from "../../../components/typography/ScriptSplitRow";
import { formatStreakAccessibilityNl } from "../../../core/progress/dayStatusModel";
import { getLevelProgress } from "../../../engine/levels";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { RADII, TABULAR_NUMS } from "../../../theme/tokens";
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
    nl: "Vrede zij met je",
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

/** Utility bar (streak and level pill, settings) above the Surayt greeting. */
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
  const itemYRef = useRef<{ streak?: number; level?: number }>({});
  const [isStatusWrapped, setIsStatusWrapped] = useState(false);

  const updateStatusWrapped = (streak?: number, level?: number) => {
    if (streak === undefined || level === undefined) return;
    const wrapped = Math.abs(level - streak) > 4;
    setIsStatusWrapped((prev) => (prev === wrapped ? prev : wrapped));
  };

  const handleStreakLayout = (e: LayoutChangeEvent) => {
    itemYRef.current.streak = e.nativeEvent.layout.y;
    updateStatusWrapped(itemYRef.current.streak, itemYRef.current.level);
  };

  const handleLevelLayout = (e: LayoutChangeEvent) => {
    itemYRef.current.level = e.nativeEvent.layout.y;
    updateStatusWrapped(itemYRef.current.streak, itemYRef.current.level);
  };

  const streakColor = practicedToday ? theme.warningText : theme.textMuted;
  const flameFill = practicedToday ? theme.saffron : "none";

  return (
    <View testID="dashboard-header" style={styles.heroHeader}>
      <View testID="dashboard-top-bar" style={styles.topBar}>
        {/* Not `accessible`: streak and level stay separate screen reader elements. */}
        <View
          testID="dashboard-status-row"
          style={[
            styles.statusPill,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderRadius: isStatusWrapped ? 22 : RADII.pill,
            },
          ]}
        >
          <Animated.View
            testID="dashboard-status-streak"
            onLayout={handleStreakLayout}
            style={pulseStyle}
          >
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
            </View>
          </Animated.View>

          {/* Keep mounted so toggling visibility cannot shrink the row and cause a wrap loop. */}
          <View
            testID="dashboard-status-divider"
            accessibilityElementsHidden={isStatusWrapped}
            importantForAccessibility={isStatusWrapped ? "no-hide-descendants" : "auto"}
            style={[
              styles.statusDivider,
              { backgroundColor: theme.border, opacity: isStatusWrapped ? 0 : 1 },
            ]}
          />

          <View
            testID="dashboard-status-level"
            onLayout={handleLevelLayout}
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

        <SettingsGearButton onPress={onOpenSettings} />
      </View>

      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={`${greeting.latin}, ${greeting.nl}`}
      >
        <ScriptSplitRow
          testID="dashboard-greeting"
          latin={greeting.latin}
          serto={greeting.serto}
          caption={greeting.nl}
          forceMode={latinOnlyGreeting ? "latin_only" : undefined}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heroHeader: {
    marginBottom: 10,
    rowGap: 6,
  },
  topBar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  statusPill: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    alignContent: "center",
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderWidth: 1,
    borderRadius: RADII.pill,
    columnGap: 10,
    rowGap: 4,
    flexShrink: 1,
  },
  statusDivider: {
    width: 1,
    height: 18,
  },
  statusItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexShrink: 0,
  },
  statusText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
    fontVariant: [...TABULAR_NUMS],
  },
});
