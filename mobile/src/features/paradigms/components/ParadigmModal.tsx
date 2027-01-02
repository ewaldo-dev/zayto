import React, { useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ArrowLeft, Play } from "lucide-react-native";
import { useRouter } from "expo-router";
import {
  BottomSheet,
  Pill,
  PILL_ROW_HIT_SLOP,
  SegmentedControl,
  type SegmentedControlOption,
  SheetHeader,
  SuryoyeButton,
} from "@suryoye-ui";
import { BoundAudioIconButton } from "../../../components/audio/BoundAudioIconButton";
import type {
  ParadigmFormEntry,
  ParadigmGroup,
} from "../../../core/db/repositories/ParadigmRepository";
import type { SentenceRow } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { useAudioItemPlaybackStatus } from "../../../engine/useAudioPlaybackState";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import { useSuryoyeTheme } from "../../../theme/colors";
import { getSertoTextStyle, padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import {
  type PracticeBarTarget,
  WordDetailPracticeBar,
} from "../../dictionary/components/WordDetailPracticeBar";
import {
  formatParadigmPersonPillNl,
  formatParadigmTenseNl,
  hasLearnerReviewedForms,
  PARADIGM_LEARNER_DISCLAIMER_NL,
  resolveInitialSelectedPerson,
  resolveMissingPersons,
} from "../model/paradigmModel";
import { matchParadigmExampleSentences } from "../model/paradigmSentenceMatcher";
import { ParadigmExamplesSection } from "./ParadigmExamplesSection";
import { ParadigmFormGrid } from "./ParadigmFormGrid";

const HERO_SERTO_STYLE = getSertoTextStyle("xl", false);

interface FormHistoryStep {
  paradigmId: string;
  person: string;
  label: string;
}

interface ParadigmModalProps {
  group: ParadigmGroup | null;
  candidateSentences: SentenceRow[];
  backLabel?: string | null;
  onNavigateBack?: () => void;
  onOpenWriteForm?: (form: ParadigmFormEntry) => void;
  onStartPractice?: (paradigmId: string) => void;
  onClose: () => void;
}

/**
 * Unified WordDetail-style paradigm sheet: displays the currently selected form
 * in the hero with person pill and Schrijf/Spreek actions, tense tabs + compact
 * form selector grid, multi-step back history, and examples for the selected form.
 */
export const ParadigmModal: React.FC<ParadigmModalProps> = ({
  group,
  candidateSentences,
  backLabel,
  onNavigateBack,
  onOpenWriteForm,
  onStartPractice,
  onClose,
}) => {
  const theme = useSuryoyeTheme();
  const router = useRouter();

  const [prevGroupKey, setPrevGroupKey] = useState<string | null>(null);
  const [activeParadigmId, setActiveParadigmId] = useState<string | null>(null);
  const [selectedPerson, setSelectedPerson] = useState<string | null>(null);
  const [history, setHistory] = useState<FormHistoryStep[]>([]);

  const groupKey = group
    ? `${group.id}::${group.initialParadigmId}::${group.initialPerson ?? ""}`
    : null;

  if (groupKey !== prevGroupKey) {
    setPrevGroupKey(groupKey);
    setActiveParadigmId(group?.initialParadigmId ?? group?.paradigms[0]?.paradigm.id ?? null);
    setSelectedPerson(group?.initialPerson ?? null);
    setHistory([]);
  }

  useEffect(() => {
    suraytAudio.stop();
    return () => {
      suraytAudio.stop();
    };
  }, [groupKey]);

  const activeEntry = useMemo(() => {
    if (!group || group.paradigms.length === 0) return null;
    return group.paradigms.find((p) => p.paradigm.id === activeParadigmId) ?? group.paradigms[0];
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

  const effectivePerson = useMemo(() => {
    if (!activeEntry) return null;
    return resolveInitialSelectedPerson(
      activeEntry,
      selectedPerson,
      matchResult.sentenceIdsByPerson
    );
  }, [activeEntry, selectedPerson, matchResult.sentenceIdsByPerson]);

  const selectedForm = useMemo(() => {
    if (!activeEntry || !effectivePerson) return activeEntry?.forms[0] ?? null;
    return (
      activeEntry.forms.find((f) => f.person === effectivePerson) ?? activeEntry.forms[0] ?? null
    );
  }, [activeEntry, effectivePerson]);

  const selectedExamples = useMemo(() => {
    if (!selectedForm) return [];
    return matchResult.examples.filter((ex) =>
      ex.matchedForms.some((f) => f.person === selectedForm.person)
    );
  }, [matchResult.examples, selectedForm]);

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

  const handleSelectPerson = useCallback(
    (nextPerson: string) => {
      if (!activeEntry || !selectedForm || nextPerson === selectedForm.person) return;
      suraytAudio.stop();
      setHistory((prev) => [
        ...prev,
        {
          paradigmId: activeEntry.paradigm.id,
          person: selectedForm.person,
          label: selectedForm.translationNl,
        },
      ]);
      setSelectedPerson(nextPerson);
    },
    [activeEntry, selectedForm]
  );

  const handleSelectTense = useCallback(
    (nextParadigmId: string) => {
      if (!group || !activeEntry || !selectedForm || nextParadigmId === activeEntry.paradigm.id) {
        return;
      }
      suraytAudio.stop();
      setHistory((prev) => [
        ...prev,
        {
          paradigmId: activeEntry.paradigm.id,
          person: selectedForm.person,
          label: selectedForm.translationNl,
        },
      ]);
      setActiveParadigmId(nextParadigmId);
      const nextEntry = group.paradigms.find((p) => p.paradigm.id === nextParadigmId);
      const keepsSamePerson = nextEntry?.forms.some((f) => f.person === selectedForm.person);
      setSelectedPerson(keepsSamePerson ? selectedForm.person : null);
    },
    [group, activeEntry, selectedForm]
  );

  const handleStepBack = useCallback(() => {
    suraytAudio.stop();
    if (history.length > 0) {
      const previous = history[history.length - 1];
      setHistory((prev) => prev.slice(0, -1));
      setActiveParadigmId(previous.paradigmId);
      setSelectedPerson(previous.person);
      return;
    }
    onNavigateBack?.();
  }, [history, onNavigateBack]);

  const handleOpenWrite = useCallback(
    (_target: PracticeBarTarget) => {
      if (!selectedForm || !onOpenWriteForm) return;
      onOpenWriteForm(selectedForm);
    },
    [onOpenWriteForm, selectedForm]
  );

  const handleStartPractice = useCallback(() => {
    if (!activeEntry) return;
    suraytAudio.stop();
    const targetId = activeEntry.paradigm.id;
    onClose();
    if (onStartPractice) {
      onStartPractice(targetId);
      return;
    }
    router.push({ pathname: "/paradigms/practice/[id]", params: { id: targetId } });
  }, [activeEntry, onClose, onStartPractice, router]);

  const hasAudio = Boolean(selectedForm && (selectedForm.audioUrl || selectedForm.audioAltUrl));
  const audioItemId = selectedForm
    ? (selectedForm.wordId ?? `${selectedForm.paradigmId}_${selectedForm.person}`)
    : null;
  const audioStatus = useAudioItemPlaybackStatus(hasAudio ? audioItemId : null);

  if (!group || !activeEntry || !selectedForm) return null;

  const allowPresentPrefix =
    activeEntry.paradigm.kind === "verb" && activeEntry.paradigm.tense === "present";
  const sertoDisplay = padSertoText(cleanSertoDisplay(selectedForm.suraytSerto));
  const latinDisplay = cleanLatinDisplay(selectedForm.suraytLat);
  const hasAudioError = audioStatus === "error";

  const activeBackLabel =
    history.length > 0
      ? `Terug naar ${history[history.length - 1].label}`
      : backLabel && onNavigateBack
        ? backLabel
        : null;

  const headerLeading = activeBackLabel ? (
    <Pill
      label={activeBackLabel}
      size="sm"
      tone="neutral"
      bordered
      shrinkable
      haptic
      accessibilityLabel={activeBackLabel}
      leadingIcon={<ArrowLeft size={13} color={theme.textSecondary} />}
      hitSlop={PILL_ROW_HIT_SLOP}
      onPress={handleStepBack}
    />
  ) : (
    <Pill label={activeEntry.paradigm.nameNl} tone="neutral" size="xs" />
  );

  const headerTrailing =
    hasAudio && audioItemId ? (
      <BoundAudioIconButton
        itemId={audioItemId}
        onPress={() => {
          suraytAudio.togglePronunciation(
            audioItemId,
            selectedForm.audioUrl,
            1.0,
            selectedForm.audioAltUrl
          );
        }}
        size="lg"
        accessibilityLabel="Beluister uitspraak"
        stopAccessibilityLabel="Stop uitspraak"
      />
    ) : undefined;

  const practiceTarget: PracticeBarTarget = {
    id: selectedForm.wordId,
    suraytLat: selectedForm.suraytLat,
    audioUrl: selectedForm.audioUrl,
    audioAltUrl: selectedForm.audioAltUrl,
  };

  return (
    <BottomSheet
      testID="paradigm-modal"
      visible
      onClose={handleClose}
      scrollable
      scrollResetKey={`${group.id}:${activeEntry.paradigm.id}:${selectedForm?.person ?? ""}`}
      header={
        <SheetHeader leading={headerLeading} trailing={headerTrailing} onClose={handleClose}>
          {hasAudioError && (
            <Text style={[styles.audioErrorBanner, { color: theme.terracottaText }]}>
              Audio niet beschikbaar
            </Text>
          )}
        </SheetHeader>
      }
    >
      <View style={styles.body}>
        <View style={styles.heroBlock}>
          {sertoDisplay.length > 0 && (
            <Text style={[HERO_SERTO_STYLE, styles.heroSerto, { color: theme.textPrimary }]}>
              {sertoDisplay}
            </Text>
          )}
          <Text style={[styles.heroLatin, { color: theme.textSecondary }]}>{latinDisplay}</Text>
          <Text style={[styles.heroNl, { color: theme.textPrimary }]}>
            {selectedForm.translationNl}
          </Text>
        </View>

        <View style={styles.pillRow}>
          <Pill label={formatParadigmPersonPillNl(selectedForm.person)} tone="primary" size="xs" />
          {activeBackLabel && <Pill label={activeEntry.paradigm.nameNl} tone="neutral" size="xs" />}
        </View>

        <WordDetailPracticeBar
          key={`paradigm_practice_${selectedForm.paradigmId}_${selectedForm.person}`}
          word={practiceTarget}
          latinDisplay={latinDisplay}
          hasSerto={sertoDisplay.length > 0}
          theme={theme}
          onOpenWrite={onOpenWriteForm ? handleOpenWrite : undefined}
        />

        <View style={[styles.selectorSection, { borderTopColor: theme.border }]}>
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

        <ParadigmFormGrid
          forms={activeEntry.forms}
          missingSlots={missingSlots}
          selectedPerson={selectedForm.person}
          theme={theme}
          onSelectPerson={handleSelectPerson}
        />

        {missingSlots.length === 0 && (
          <SuryoyeButton
            testID="paradigm-start-practice-btn"
            label="Oefen dit rijtje"
            variant="primary"
            icon={Play}
            onPress={handleStartPractice}
          />
        )}
      </View>

        {Boolean(activeEntry.paradigm.noteNl) && (
          <Text style={[styles.noteText, { color: theme.textSecondary }]}>
            {activeEntry.paradigm.noteNl}
          </Text>
        )}

        <ParadigmExamplesSection
          selectedForm={selectedForm}
          examples={selectedExamples}
          allowPresentPrefix={allowPresentPrefix}
          theme={theme}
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
  audioErrorBanner: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
    marginTop: 6,
    textAlign: "right",
  },
  body: {
    gap: 14,
  },
  heroBlock: {
    alignItems: "stretch",
    gap: 3,
  },
  heroSerto: {
    alignSelf: "stretch",
    textAlign: "right",
  },
  heroLatin: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 16,
  },
  heroNl: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 20,
    marginTop: 2,
  },
  pillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  selectorSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    gap: 10,
  },
  noteText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  disclaimerText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 8,
    lineHeight: 12,
  },
});
