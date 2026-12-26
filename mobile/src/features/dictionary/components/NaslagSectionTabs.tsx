import React from "react";
import { BookOpen, BookText, Search } from "lucide-react-native";
import {
  SegmentedControl,
  type SegmentedControlOption,
} from "../../../components/suryoye-ui/SegmentedControl";

export type NaslagSection = "words" | "readings" | "surcofo";

const SECTION_OPTIONS: readonly SegmentedControlOption<NaslagSection>[] = [
  {
    value: "words",
    label: "Woordenboek",
    weight: 1.32,
    testID: "naslag-tab-words",
    renderIcon: (color) => <Search size={13} color={color} />,
  },
  {
    value: "readings",
    label: "Verhalen",
    weight: 0.94,
    testID: "naslag-tab-readings",
    renderIcon: (color) => <BookOpen size={13} color={color} />,
  },
  {
    value: "surcofo",
    label: "Grammatica",
    weight: 1.08,
    testID: "naslag-tab-surcofo",
    renderIcon: (color) => <BookText size={13} color={color} />,
  },
];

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
