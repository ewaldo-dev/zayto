import React, { useMemo } from "react";
import { useWindowDimensions } from "react-native";
import { BookOpen, BookText, Languages, Search } from "lucide-react-native";
import { SegmentedControl, type SegmentedControlOption } from "@suryoye-ui";

export type NaslagSection = "words" | "readings" | "surcofo" | "alphabet";

const SCROLL_WIDTH_BREAKPOINT = 340;
const ICON_WIDTH_BREAKPOINT = 360;
const COMPACT_FONT_SCALE_THRESHOLD = 1.15;

interface NaslagSectionTabsProps {
  activeSection: NaslagSection;
  onSelectSection: (section: NaslagSection) => void;
}

/**
 * Compact 4-tab segmented control for Naslag with a Reanimated sliding pill on
 * standard widths, inline icons to the left of labels on normal/wide screens (>= 360dp),
 * and automatic icon hiding / horizontal scroll on small screens or enlarged fonts.
 */
export const NaslagSectionTabs: React.FC<NaslagSectionTabsProps> = ({
  activeSection,
  onSelectSection,
}) => {
  const { width, fontScale } = useWindowDimensions();
  const needsScroll = width < SCROLL_WIDTH_BREAKPOINT || fontScale > COMPACT_FONT_SCALE_THRESHOLD;
  const showIcons = width >= ICON_WIDTH_BREAKPOINT && fontScale <= COMPACT_FONT_SCALE_THRESHOLD;

  const options = useMemo<readonly SegmentedControlOption<NaslagSection>[]>(
    () => [
      {
        value: "words",
        label: "Woorden",
        weight: 1.02,
        testID: "naslag-tab-words",
        renderIcon: showIcons ? (color) => <Search size={12} color={color} /> : undefined,
      },
      {
        value: "readings",
        label: "Verhalen",
        weight: 1.08,
        testID: "naslag-tab-readings",
        renderIcon: showIcons ? (color) => <BookOpen size={12} color={color} /> : undefined,
      },
      {
        value: "surcofo",
        label: "Regels",
        accessibilityLabel: "Grammatica en taalregels",
        weight: 0.92,
        testID: "naslag-tab-surcofo",
        renderIcon: showIcons ? (color) => <BookText size={12} color={color} /> : undefined,
      },
      {
        value: "alphabet",
        label: "Olafbeṯ",
        accessibilityLabel: "Olafbeṯ, alfabet en schrijfgids",
        weight: 0.98,
        testID: "naslag-tab-alphabet",
        renderIcon: showIcons ? (color) => <Languages size={12} color={color} /> : undefined,
      },
    ],
    [showIcons]
  );

  return (
    <SegmentedControl
      testID="naslag-section-tabs"
      variant="track"
      size="sm"
      scrollable={needsScroll}
      animated={!needsScroll}
      haptic="selection"
      options={options}
      value={activeSection}
      onChange={onSelectSection}
    />
  );
};
