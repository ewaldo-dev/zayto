import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { BookOpen, BookText, Search } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

export type NaslagSection = "words" | "readings" | "surcofo";

type NaslagTabIcon = "words" | "readings" | "surcofo";

interface NaslagSectionTab {
  key: NaslagSection;
  label: string;
  icon: NaslagTabIcon;
  weight: number;
}

const SECTION_TABS: readonly NaslagSectionTab[] = [
  { key: "words", label: "Woordenboek", icon: "words", weight: 1.32 },
  { key: "readings", label: "Verhalen", icon: "readings", weight: 0.94 },
  { key: "surcofo", label: "Grammatica", icon: "surcofo", weight: 1.08 },
];

const COMPACT_WIDTH_BREAKPOINT = 520;
const COMPACT_FONT_SCALE_THRESHOLD = 1.15;

interface NaslagSectionTabsProps {
  activeSection: NaslagSection;
  onSelectSection: (section: NaslagSection) => void;
}

/**
 * Responsive 3-tab segmented control. On compact screens (or enlarged system font)
 * icons stack above labels so words never break mid-word; tabs keep their intrinsic
 * width so narrow devices fall back to horizontal scrolling instead of truncation.
 */
export const NaslagSectionTabs: React.FC<NaslagSectionTabsProps> = ({
  activeSection,
  onSelectSection,
}) => {
  const theme = useSuryoyeTheme();
  const { width, fontScale } = useWindowDimensions();
  const stackIcon = width < COMPACT_WIDTH_BREAKPOINT || fontScale > COMPACT_FONT_SCALE_THRESHOLD;

  return (
    <View
      style={[styles.segmentTrack, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        bounces={false}
        overScrollMode="never"
        style={styles.segmentScroll}
        contentContainerStyle={styles.segmentScrollContent}
      >
        {SECTION_TABS.map((tab) => {
          const active = activeSection === tab.key;
          const foregroundColor = active ? theme.onPrimary : theme.textSecondary;
          const Icon =
            tab.icon === "words" ? Search : tab.icon === "readings" ? BookOpen : BookText;
          return (
            <Pressable
              key={tab.key}
              testID={`naslag-tab-${tab.key}`}
              onPress={() => {
                triggerSelectionHaptic();
                onSelectSection(tab.key);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[
                styles.segmentBtn,
                stackIcon ? styles.segmentBtnStacked : styles.segmentBtnInline,
                { flexGrow: tab.weight, flexShrink: 0, flexBasis: "auto" },
                active && { backgroundColor: theme.primary },
              ]}
            >
              <Icon size={13} color={foregroundColor} />
              <Text style={[styles.segmentLabel, { color: foregroundColor }]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  segmentTrack: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden",
  },
  segmentScroll: {
    flexGrow: 0,
  },
  segmentScrollContent: {
    flexGrow: 1,
    flexDirection: "row",
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    borderRadius: 10,
    paddingVertical: 6,
  },
  segmentBtnInline: {
    flexDirection: "row",
    gap: 5,
    paddingHorizontal: 10,
  },
  segmentBtnStacked: {
    flexDirection: "column",
    gap: 3,
    paddingHorizontal: 8,
  },
  segmentLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    textAlign: "center",
  },
});
