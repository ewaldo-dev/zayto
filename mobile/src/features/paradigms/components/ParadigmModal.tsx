import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LayoutChangeEvent, ScrollView, StyleSheet, Text, View } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import {
  BottomSheet,
  Pill,
  PILL_ROW_HIT_SLOP,
  SectionHeader,
  SegmentedControl,
  type SegmentedControlOption,
  SheetHeader,
  SurfaceCard,
} from "@suryoye-ui";
import { BoundAudioIconButton } from "../../../components/audio/BoundAudioIconButton";
import type { ParadigmGroup } from "../../../core/db/repositories/ParadigmRepository";
import type { SentenceRow } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import { useSuryoyeTheme } from "../../../theme/colors";
import { getSertoTextStyle, padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import {
  formatParadigmHeaderSubtitleNl,
  formatParadigmTenseNl,
  hasLearnerReviewedForms,
  PARADIGM_LEARNER_DISCLAIMER_NL,
  resolveMissingPersons,
  selectAnchorForm,
} from "../model/paradigmModel";
import { matchParadigmExampleSentences } from "../model/paradigmSentenceMatcher";
import { ParadigmExamplesSection } from "./ParadigmExamplesSection";

const FORM_SERTO_STYLE = getSertoTextStyle("sm", false);

interface ParadigmModalProps {
  group: ParadigmGroup | null;
  candidateSentences: SentenceRow[];
  backLabel?: string | null;
  onNavigateBack?: () => void;
  onClose: () => void;
}

/**
 * General bottom-sheet modal displaying any paradigm (verb tenses, adjectives,
 * colors, animals, persons, fixed forms) with Dutch labels, anchor audio,
 * matched audio example sentences with auto-scroll, missing slots, and disclaimer.
 */
export const ParadigmModal: React.FC<ParadigmModalProps> = ({
  group,
  candidateSentences,
  backLabel,
  onNavigateBack,
  onClose,
}) => {
  const theme = useSuryoyeTheme();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const examplesYRef = useRef(0);

  const [prevGroupKey, setPrevGroupKey] = useState<string | null>(null);
  const [activeParadigmId, setActiveParadigmId] = useState<string | null>(null);
  const [highlightedSentenceId, setHighlightedSentenceId] = useState<string | null>(null);

  const groupKey = group ? `${group.id}::${group.initialParadigmId}` : null;
  if (groupKey !== prevGroupKey) {
    setPrevGroupKey(groupKey);
    setActiveParadigmId(group?.initialParadigmId ?? group?.paradigms[0]?.paradigm.id ?? null);
    setHighlightedSentenceId(null);
    examplesYRef.current = 0;
  }

  useEffect(() => {
    suraytAudio.stop();
    return () => {
      suraytAudio.stop();
    };
  }, [groupKey]);

  const activeEntry = useMemo(() => {
    if (!group || group.paradigms.length === 0) return null;
    return (
      group.paradigms.find((p) => p.paradigm.id === activeParadigmId) ?? group.paradigms[0]
    );
  }, [group, activeParadigmId]);

  const tenseOptions = useMemo<readonly SegmentedControlOption<string>[]>(() => {
    if (!group || group.paradigms.length < 2) return [];
    return group.paradigms.map((entry) => ({
      value: entry.paradigm.id,
      label: formatParadigmTenseNl(entry.paradigm.tense) ?? entry.paradigm.nameNl,
    }));
  }, [group]);

  const matchResult = useMemo(() => {
    if (!activeEntry) {
      return { examples: [], sentenceIdsByPerson: new Map<string, string[]>() };
    }
    return matchParadigmExampleSentences(activeEntry, candidateSentences);
  }, [activeEntry, candidateSentences]);

  const anchorForm = useMemo(
    () => (activeEntry ? selectAnchorForm(activeEntry) : null),
    [activeEntry]
  );
  const missingSlots = useMemo(
    () => (activeEntry ? resolveMissingPersons(activeEntry) : []),
    [activeEntry]
  );
  const showDisclaimer = useMemo(
    () => (activeEntry ? hasLearnerReviewedForms([activeEntry]) : false),
    [activeEntry]
  );

  const handleClose = useCallback(() => {
    suraytAudio.stop();
    onClose();
  }, [onClose]);

  const handleSelectTense = useCallback((nextId: string) => {
    suraytAudio.stop();
    setActiveParadigmId(nextId);
    setHighlightedSentenceId(null);
    examplesYRef.current = 0;
  }, []);

  const handleExamplesLayout = useCallback((event: LayoutChangeEvent) => {
    examplesYRef.current = event.nativeEvent.layout.y;
  }, []);

  const handleJumpToSentence = useCallback((sentenceId: string) => {
    setHighlightedSentenceId(sentenceId);
    scrollViewRef.current?.scrollTo({ y: examplesYRef.current, animated: true });
  }, []);

  if (!group || !activeEntry) return null;

  const allowPresentPrefix =
    activeEntry.paradigm.kind === "verb" && activeEntry.paradigm.tense === "present";
  const headerSubtitle = formatParadigmHeaderSubtitleNl(activeEntry);
  const singleTenseLabel =
    tenseOptions.length === 0 ? formatParadigmTenseNl(activeEntry.paradigm.tense) : null;

  return (
    <BottomSheet
      testID="paradigm-modal"
      visible
      onClose={handleClose}
      scrollable
      scrollViewRef={scrollViewRef}
      scrollResetKey={`${group.id}:${activeEntry.paradigm.id}`}
      header={
        <SheetHeader
          title={activeEntry.paradigm.nameNl}
          subtitle={headerSubtitle}
          onClose={handleClose}
        >
          {backLabel && onNavigateBack && (
            <View style={styles.backRow}>
              <Pill
                label={backLabel}
                size="sm"
                tone="neutral"
                bordered
                haptic
                accessibilityLabel={backLabel}
                leadingIcon={<ArrowLeft size={13} color={theme.textSecondary} />}
                hitSlop={PILL_ROW_HIT_SLOP}
                onPress={() => {
                  suraytAudio.stop();
                  onNavigateBack();
                }}
              />
            </View>
          )}
        </SheetHeader>
      }
    >
      <View style={styles.body}>
        {tenseOptions.length >= 2 && (
          <SegmentedControl
            testID="paradigm-tense-tabs"
            variant="track"
            size="sm"
            haptic="selection"
            options={tenseOptions}
            value={activeEntry.paradigm.id}
            onChange={handleSelectTense}
          />
        )}

        {anchorForm && (
          <SurfaceCard tone="surface" padding="sm" style={styles.anchorCard}>
            <View style={styles.anchorTextWrap}>
              <Text style={[styles.anchorKicker, { color: theme.textMuted }]}>Klinkt zoals</Text>
              <Text style={[styles.anchorFormText, { color: theme.textPrimary }]}>
                {anchorForm.suraytLat} ({anchorForm.translationNl})
              </Text>
            </View>
            <BoundAudioIconButton
              itemId={anchorForm.wordId ?? `${anchorForm.paradigmId}_${anchorForm.person}`}
              onPress={() => {
                suraytAudio.togglePronunciation(
                  anchorForm.wordId ?? `${anchorForm.paradigmId}_${anchorForm.person}`,
                  anchorForm.audioUrl,
                  1.0,
                  anchorForm.audioAltUrl
                );
              }}
              size="md"
              accessibilityLabel={`Beluister voorbeeld ${anchorForm.suraytLat}`}
              stopAccessibilityLabel="Stop audio"
            />
          </SurfaceCard>
        )}

        <View style={styles.tableBlock}>
          <SectionHeader variant="kicker" title={singleTenseLabel ?? "Alle vormen"} />
          <SurfaceCard tone="surface" padding="none">
            {activeEntry.forms.map((form, idx) => {
              const hasAudio = Boolean(form.audioUrl || form.audioAltUrl);
              const sentenceIds = matchResult.sentenceIdsByPerson.get(form.person);
              const firstSentenceId = sentenceIds?.[0] ?? null;
              const cleanedSerto = form.suraytSerto ? cleanSertoDisplay(form.suraytSerto) : "";
              const isLastRow = idx === activeEntry.forms.length - 1 && missingSlots.length === 0;
              const audioItemId = form.wordId ?? `${form.paradigmId}_${form.person}`;

              return (
                <View
                  key={`${form.paradigmId}_${form.person}`}
                  style={[
                    styles.formRow,
                    !isLastRow && {
                      borderBottomColor: theme.border,
                      borderBottomWidth: StyleSheet.hairlineWidth,
                    },
                  ]}
                >
                  <View style={styles.formTopLine}>
                    <Text style={[styles.translationText, { color: theme.textSecondary }]}>
                      {form.translationNl}
                    </Text>
                    {hasAudio ? (
                      <BoundAudioIconButton
                        itemId={audioItemId}
                        onPress={() => {
                          suraytAudio.togglePronunciation(
                            audioItemId,
                            form.audioUrl,
                            1.0,
                            form.audioAltUrl
                          );
                        }}
                        size="sm"
                        accessibilityLabel={`Beluister ${form.suraytLat}`}
                        stopAccessibilityLabel="Stop audio"
                      />
                    ) : firstSentenceId ? (
                      <Pill
                        label="In zin"
                        size="sm"
                        tone="primary"
                        haptic
                        hitSlop={PILL_ROW_HIT_SLOP}
                        accessibilityLabel={`Ga naar voorbeeldzin met ${form.suraytLat}`}
                        onPress={() => handleJumpToSentence(firstSentenceId)}
                      />
                    ) : null}
                  </View>

                  <View style={styles.formBottomLine}>
                    <Text style={[styles.latinText, { color: theme.textPrimary }]}>
                      {form.suraytLat}
                    </Text>
                    {cleanedSerto.length > 0 && (
                      <Text
                        style={[FORM_SERTO_STYLE, styles.sertoText, { color: theme.textPrimary }]}
                      >
                        {padSertoText(cleanedSerto)}
                      </Text>
                    )}
                  </View>
                </View>
              );
            })}

            {missingSlots.map((slot, idx) => {
              const isLast = idx === missingSlots.length - 1;
              return (
                <View
                  key={`missing_${slot.person}`}
                  style={[
                    styles.missingRow,
                    !isLast && {
                      borderBottomColor: theme.border,
                      borderBottomWidth: StyleSheet.hairlineWidth,
                    },
                  ]}
                >
                  <Text style={[styles.translationText, { color: theme.textMuted }]}>
                    {slot.labelNl}
                  </Text>
                  <Text style={[styles.pendingLabel, { color: theme.textMuted }]}>Volgt nog</Text>
                </View>
              );
            })}
          </SurfaceCard>
        </View>

        {Boolean(activeEntry.paradigm.noteNl) && (
          <Text style={[styles.noteText, { color: theme.textSecondary }]}>
            {activeEntry.paradigm.noteNl}
          </Text>
        )}

        <ParadigmExamplesSection
          examples={matchResult.examples}
          allowPresentPrefix={allowPresentPrefix}
          highlightedSentenceId={highlightedSentenceId}
          theme={theme}
          onLayout={handleExamplesLayout}
        />

        {showDisclaimer && (
          <Text style={[styles.disclaimerText, { color: theme.textMuted }]}>
            {PARADIGM_LEARNER_DISCLAIMER_NL}
          </Text>
        )}
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
  },
  body: {
    gap: 14,
  },
  anchorCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  anchorTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  anchorKicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  anchorFormText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
    lineHeight: 20,
  },
  tableBlock: {
    gap: 6,
  },
  formRow: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  formTopLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  formBottomLine: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  translationText: {
    flexShrink: 1,
    minWidth: 0,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 17,
  },
  latinText: {
    flex: 1,
    minWidth: 0,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    lineHeight: 21,
  },
  sertoText: {
    flexShrink: 1,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  missingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  pendingLabel: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    fontStyle: "italic",
  },
  noteText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  disclaimerText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 18,
  },
});
