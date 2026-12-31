import React from "react";
import { SegmentedControl, type SegmentedControlOption } from "@suryoye-ui";

export type NaslagSection = "words" | "readings" | "surcofo" | "alphabet";

const SECTION_OPTIONS: readonly SegmentedControlOption<NaslagSection>[] = [
  {
    value: "words",
    label: "Woorden",
    weight: 1.02,
    testID: "naslag-tab-words",
  },
  {
    value: "readings",
    label: "Verhalen",
    weight: 1.08,
    testID: "naslag-tab-readings",
  },
  {
    value: "surcofo",
    label: "Gram.",
    accessibilityLabel: "Grammatica",
    weight: 0.86,
    testID: "naslag-tab-surcofo",
  },
  {
    value: "alphabet",
    label: "Olafbeṯ",
    accessibilityLabel: "Olafbeṯ, alfabet en schrijfgids",
    weight: 1.04,
    testID: "naslag-tab-alphabet",
  },
];

interface NaslagSectionTabsProps {
  activeSection: NaslagSection;
  onSelectSection: (section: NaslagSection) => void;
}

/**
 * Responsive 4-tab text-only segmented control for Naslag. Text-only labels let all
 * four tabs fit side-by-side on 360dp phones without scrolling, while intrinsic widths
 * and horizontal scroll protect 320dp and enlarged system font scales from truncation.
 */
export const NaslagSectionTabs: React.FC<NaslagSectionTabsProps> = ({
  activeSection,
  onSelectSection,
}) => (
  <SegmentedControl
    variant="track"
    size="md"
    scrollable
    responsiveStack
    haptic="selection"
    options={SECTION_OPTIONS}
    value={activeSection}
    onChange={onSelectSection}
  />
);
