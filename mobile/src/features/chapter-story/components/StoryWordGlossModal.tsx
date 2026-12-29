import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Volume2 } from "lucide-react-native";
import {
  BottomSheet,
  EmptyStateView,
  Pill,
  SheetHeader,
  SurfaceCard,
  WordListRow,
} from "@suryoye-ui";
import { GlossaryWordDetail } from "../../../components/glossary/GlossaryWordDetail";
import type { StoryWordGloss } from "../../../core/db/repositories";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { suraytAudio } from "../../../engine/audio";
import { hasPlayableAudio } from "../../../engine/audioSequenceModel";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import type { ActiveGlossModalState } from "../hooks/useChapterStoryController";

interface StoryWordGlossModalProps {
  modalState: ActiveGlossModalState | null;
  allowSentenceNlHint?: boolean;
  onClose: () => void;
}

/**
 * Compact bottom sheet showing direct Dutch translation, Serto/Latin forms,
 * and pronunciation audio for tapped words or a sentence's linked words (1C-2).
 * In reading mode, hosts the graduated-scaffolding full-sentence NL check at
 * the bottom of the same ScrollView so long word lists stay reachable on 360dp screens.
 */
export const StoryWordGlossModal: React.FC<StoryWordGlossModalProps> = ({
  modalState,
  allowSentenceNlHint = false,
  onClose,
}) => {
  const theme = useSuryoyeTheme();
  const [expandedSentenceId, setExpandedSentenceId] = useState<string | null>(null);

  const sentenceId = modalState?.sentenceId ?? null;
  const isSentenceNlExpanded = sentenceId !== null && expandedSentenceId === sentenceId;

  const handleClose = () => {
    setExpandedSentenceId(null);
    onClose();
  };

  const selected = modalState?.selectedGloss ?? null;
  const listItems = modalState?.sentenceGlosses ?? [];
  const effectiveTranslationNl = (modalState?.sentenceTranslationNl ?? "").trim();
  const showSentenceNlSection = allowSentenceNlHint && effectiveTranslationNl.length > 0;

  const headerTitle = selected
    ? "Woorduitleg"
    : listItems.length > 0
      ? "Woorden in deze zin"
      : "Zinshulp";

  const handlePlayWord = (gloss: StoryWordGloss) => {
    if (!hasPlayableAudio(gloss)) return;
    triggerSelectionHaptic();
    void suraytAudio.playPreview(
      `story_gloss_${gloss.wordId}`,
      gloss.audioUrl,
      1.0,
      gloss.audioAltUrl
    );
  };

  return (
    <BottomSheet
      visible={modalState !== null}
      onClose={handleClose}
      scrollable
      scrollHint
      scrollResetKey={`${sentenceId ?? ""}:${selected?.wordId ?? "list"}`}
      maxHeight="78%"
      contentPaddingHorizontal={20}
      backdropAccessibilityLabel="Sluit woorduitleg"
      header={<SheetHeader title={headerTitle} onClose={handleClose} />}
    >
      {selected ? (
        <SurfaceCard tone="surface" padding="md">
          <GlossaryWordDetail
            serto={cleanSertoDisplay(selected.suraytSerto)}
            latin={cleanLatinDisplay(selected.suraytLat)}
            translationNl={selected.translationNl}
            meta={selected.partOfSpeech}
          >
            {hasPlayableAudio(selected) && (
              <View style={styles.singleAudio}>
                <Pill
                  label="Beluister"
                  size="md"
                  tone="primary"
                  bordered
                  onPress={() => handlePlayWord(selected)}
                  accessibilityLabel={`Beluister ${cleanLatinDisplay(selected.suraytLat)}`}
                  leadingIcon={<Volume2 size={16} color={theme.primaryText} />}
                />
              </View>
            )}
          </GlossaryWordDetail>
        </SurfaceCard>
      ) : listItems.length > 0 ? (
        <View>
          {listItems.map((item, idx) => (
            <WordListRow
              key={item.wordId}
              primaryText={item.translationNl}
              secondaryText={cleanLatinDisplay(item.suraytLat)}
              serto={item.suraytSerto}
              sertoPosition="trailing"
              sertoVariant="sm"
              showDivider={idx < listItems.length - 1}
              audio={
                hasPlayableAudio(item)
                  ? {
                      size: "sm",
                      onPress: () => handlePlayWord(item),
                      accessibilityLabel: `Beluister ${cleanLatinDisplay(item.suraytLat)}`,
                    }
                  : undefined
              }
            />
          ))}
        </View>
      ) : (
        <EmptyStateView
          variant="inline"
          message="Voor deze zin zijn nog geen losse woorden gekoppeld."
        />
      )}

      {showSentenceNlSection && (
        <View style={[styles.sentenceHintWrap, { borderTopColor: theme.border }]}>
          {isSentenceNlExpanded ? (
            <SurfaceCard tone="surface" padding="sm" style={styles.sentenceHintCard}>
              <Text style={[styles.sentenceHintLabel, { color: theme.textMuted }]}>
                Hele zin in het Nederlands
              </Text>
              <Text style={[styles.sentenceHintText, { color: theme.textPrimary }]}>
                {effectiveTranslationNl}
              </Text>
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  setExpandedSentenceId(null);
                }}
                hitSlop={14}
                accessibilityRole="button"
                accessibilityLabel="Verberg Nederlandse zin"
                style={styles.sentenceHintToggleBtn}
              >
                <Text style={[styles.sentenceHintLink, { color: theme.textMuted }]}>
                  Verberg zin in NL
                </Text>
              </Pressable>
            </SurfaceCard>
          ) : (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setExpandedSentenceId(sentenceId);
              }}
              hitSlop={14}
              accessibilityRole="button"
              accessibilityLabel="Kom je er niet uit? Toon zin in het Nederlands"
              style={styles.sentenceHintTrigger}
            >
              <Text style={[styles.sentenceHintLink, { color: theme.textMuted }]}>
                Kom je er niet uit? Toon zin in NL
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  singleAudio: {
    alignItems: "flex-start",
  },
  sentenceHintWrap: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sentenceHintTrigger: {
    paddingVertical: 6,
    alignItems: "center",
  },
  sentenceHintLink: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12.5,
    textDecorationLine: "underline",
  },
  sentenceHintCard: {
    gap: 6,
  },
  sentenceHintLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 0.3,
  },
  sentenceHintText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
  },
  sentenceHintToggleBtn: {
    alignSelf: "flex-start",
    paddingTop: 4,
  },
});
