import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { suraytAudio } from "../../engine/audio";
import { useSuryoyeTheme } from "../../theme/colors";
import { TabScreenHeader } from "@suryoye-ui";
import { AlphabetReferencePane } from "../alphabet/components/AlphabetReferencePane";
import { useAlphabetHubController } from "../alphabet/hooks/useAlphabetHubController";
import { ReferenceLibraryPane } from "../reading/components/ReferenceLibraryPane";
import { DictionaryWordsPane } from "./components/DictionaryWordsPane";
import { NaslagSection, NaslagSectionTabs } from "./components/NaslagSectionTabs";

function NaslagAlphabetPane({ isActive }: { isActive: boolean }) {
  const alphabetCtrl = useAlphabetHubController();
  useEffect(() => {
    if (!isActive && alphabetCtrl.selectedLetter) {
      alphabetCtrl.setSelectedLetter(null);
    }
  }, [isActive, alphabetCtrl]);

  const effectiveCtrl = isActive ? alphabetCtrl : { ...alphabetCtrl, selectedLetter: null };
  return <AlphabetReferencePane ctrl={effectiveCtrl} showPracticeAction insideTabBar />;
}

/**
 * Unified offline Surayt-Dutch Reference (Naslag) hub with in-place switching
 * between Woorden, Verhalen (Qëryono), Regels (Surcofo), and Olafbeṯ (alphabet & script guide).
 * A section mounts on its first visit and then stays, so it keeps its scroll and search.
 */
export default function DictionaryScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const { section } = useLocalSearchParams<{ section?: string | string[] }>();
  const rawSectionParam = Array.isArray(section) ? section[0] : section;
  const normalizedSectionParam: NaslagSection | null =
    rawSectionParam === "readings" ||
    rawSectionParam === "surcofo" ||
    rawSectionParam === "alphabet" ||
    rawSectionParam === "words"
      ? rawSectionParam
      : null;
  const [prevSectionParam, setPrevSectionParam] = useState<NaslagSection | null>(
    normalizedSectionParam
  );
  const [activeSection, setActiveSection] = useState<NaslagSection>(
    normalizedSectionParam ?? "words"
  );
  const [pendingSections, setPendingSections] = useState<NaslagSection[]>([]);
  const [visitedSections, setVisitedSections] = useState<NaslagSection[]>(() => [activeSection]);
  if (!visitedSections.includes(activeSection)) {
    setVisitedSections([...visitedSections, activeSection]);
  }
  const prevAnimatedSectionRef = useRef<NaslagSection>(activeSection);
  const sectionOpacity = useSharedValue(1);
  const sectionTranslateY = useSharedValue(0);

  useEffect(() => {
    if (prevAnimatedSectionRef.current === activeSection) {
      return;
    }
    prevAnimatedSectionRef.current = activeSection;
    // The section that just got hidden stays mounted, so nothing else ends these.
    Keyboard.dismiss();
    suraytAudio.stop();
    if (reducedMotion) {
      sectionOpacity.set(1);
      sectionTranslateY.set(0);
      return;
    }
    sectionOpacity.set(0.35);
    sectionTranslateY.set(5);
    sectionOpacity.set(withTiming(1, { duration: 150, easing: Easing.out(Easing.cubic) }));
    sectionTranslateY.set(withTiming(0, { duration: 150, easing: Easing.out(Easing.cubic) }));
  }, [activeSection, reducedMotion, sectionOpacity, sectionTranslateY]);

  const sectionAnimatedStyle = useAnimatedStyle(() => ({
    opacity: sectionOpacity.value,
    transform: [{ translateY: sectionTranslateY.value }],
  }));

  if (normalizedSectionParam !== prevSectionParam) {
    setPrevSectionParam(normalizedSectionParam);
    if (normalizedSectionParam === null) {
      if (pendingSections.length > 0) {
        setPendingSections([]);
      }
    } else {
      const pendingIdx = pendingSections.indexOf(normalizedSectionParam);
      if (pendingIdx >= 0) {
        // Consume this in-flight local setParams update (and any earlier superseded ones)
        // without bouncing activeSection back.
        setPendingSections(pendingSections.slice(pendingIdx + 1));
      } else {
        // External deep link that was not triggered locally: apply immediately.
        if (pendingSections.length > 0) {
          setPendingSections([]);
        }
        setActiveSection(normalizedSectionParam);
      }
    }
  }

  const handleSelectSection = useCallback(
    (next: NaslagSection) => {
      if (next === activeSection) {
        return;
      }
      setActiveSection(next);
      // Back on the section the route already names: its param may never change again, so a
      // queued one would later swallow a deep link.
      setPendingSections((prev) => (next === normalizedSectionParam ? [] : [...prev, next]));
      router.setParams({ section: next });
    },
    [activeSection, normalizedSectionParam, router]
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <View style={[styles.naslagBar, { borderBottomColor: theme.border }]}>
        <TabScreenHeader title="Naslag">
          <NaslagSectionTabs activeSection={activeSection} onSelectSection={handleSelectSection} />
        </TabScreenHeader>
      </View>

      <Animated.View style={[styles.sectionPane, sectionAnimatedStyle]}>
        {visitedSections.map((id) => {
          const isActive = id === activeSection;
          return (
            <View
              key={id}
              style={[styles.sectionPane, !isActive && styles.hiddenPane]}
              importantForAccessibility={isActive ? "auto" : "no-hide-descendants"}
              accessibilityElementsHidden={!isActive}
            >
              {id === "words" ? (
                <DictionaryWordsPane isActive={isActive} />
              ) : id === "alphabet" ? (
                <NaslagAlphabetPane isActive={isActive} />
              ) : (
                <ReferenceLibraryPane mode={id} isActive={isActive} />
              )}
            </View>
          );
        })}
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  sectionPane: { flex: 1 },
  hiddenPane: { display: "none" },
  naslagBar: {
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
