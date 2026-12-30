import React from "react";
import { StyleSheet, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { SectionHeader, SurfaceCard, WordListRow } from "@suryoye-ui";
import type { DictionaryWordEntry } from "../../../core/db/repositories/WordRepository";
import { suraytAudio } from "../../../engine/audio";
import { cleanLatinDisplay } from "../../../engine/suraytLinguistics";
import type { SuryoyeTheme } from "../../../theme/colors";

interface WordDetailLinkedWordsProps {
  title: string;
  icon?: React.ReactNode;
  entries: DictionaryWordEntry[];
  showStatusDot?: boolean;
  theme: SuryoyeTheme;
  onSelectWord: (wordId: string) => void;
}

/**
 * Links to component words ("Opgebouwd uit") or lexically related words
 * ("Verwante woorden") inside WordDetailModal.
 */
export const WordDetailLinkedWords: React.FC<WordDetailLinkedWordsProps> = ({
  title,
  icon,
  entries,
  showStatusDot = false,
  theme,
  onSelectWord,
}) => {
  if (entries.length === 0) return null;

  const resolveDotColor = (state: DictionaryWordEntry["learningState"]) => {
    if (state === "mastered") return theme.successText;
    return state === "new" ? theme.border : theme.saffronIndicator;
  };

  return (
    <View style={styles.section}>
      <SectionHeader variant="title" icon={icon} title={title} />
      <SurfaceCard tone="surface" padding="none">
        {entries.map(({ word, learningState }, index) => {
          const latin = cleanLatinDisplay(word.suraytLat);
          return (
            <WordListRow
              key={word.id}
              primaryText={word.translationNl}
              secondaryText={latin}
              accessibilityLabel={`${word.translationNl}, ${latin}`}
              haptic
              onPress={() => {
                suraytAudio.stop();
                onSelectWord(word.id);
              }}
              trailing={
                <>
                  {showStatusDot && (
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: resolveDotColor(learningState) },
                      ]}
                    />
                  )}
                  <ChevronRight size={15} color={theme.textMuted} />
                </>
              }
              showDivider={index < entries.length - 1}
              style={styles.row}
            />
          );
        })}
      </SurfaceCard>
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    gap: 8,
  },
  row: {
    paddingHorizontal: 12,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
