import type React from "react";
import { useRef } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { BookOpen, CheckCircle2, Circle, ClipboardList, Flame } from "lucide-react-native";
import {
  EmptyStateView,
  Pill,
  PILL_ROW_HIT_SLOP,
  ScreenTopBar,
  SurfaceCard,
  SuryoyeButton,
} from "@suryoye-ui";
import { formatActiveTodayNl } from "../../core/progress/dayStatusModel";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { useAppStore } from "../../store/useAppStore";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { cleanSertoDisplay } from "../../engine/suraytLinguistics";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { ReadingAudioBar } from "./components/ReadingAudioBar";
import { ReadingGlossarySheet } from "./components/ReadingGlossarySheet";
import { ReadingPaginationBar } from "./components/ReadingPaginationBar";
import { ReadingParagraphCard } from "./components/ReadingParagraphCard";
import { ReadingStoryControls } from "./components/ReadingStoryControls";
import { useReadingDetailController } from "./hooks/useReadingDetailController";

/**
 * Modular Qëryono story reader with paged/full view modes, persisted bookmarks,
 * paragraph-level story audio with floating mini-player, inline Serto and Latin
 * Fušoqe glosses, per-sentence Dutch toggles, and instant header access to exercises.
 */
export default function ReadingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Remount per story so bookmark, toggles, and scroll position never leak into the next one.
  return <ReadingDetailContent key={id} id={id} />;
}

function ReadingDetailContent({ id }: { id: string }) {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const isRewardRevealedRef = useRef(false);
  const activeToday = useAppStore(formatActiveTodayNl);

  const ctrl = useReadingDetailController(id, scrollRef);

  /** Only once: paging back to the last part lays the reward out again. */
  const revealReward = () => {
    if (isRewardRevealedRef.current) return;
    isRewardRevealedRef.current = true;
    scrollRef.current?.scrollToEnd({ animated: true });
  };

  const handleBack = () => {
    navigateBackOrReplace(router, {
      pathname: "/(tabs)/dictionary",
      params: { section: "readings" },
    });
  };

  if (!ctrl.story) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top"]}
      >
        <EmptyStateView message="Leestekst niet gevonden." onAction={handleBack} />
      </SafeAreaView>
    );
  }

  const { story } = ctrl;
  const hasStoryAudio = ctrl.audioParaIndices.length > 0;
  const currentAudioPos = ctrl.audioParaIndices.indexOf(ctrl.activeAudioParaIdx);
  const activeAudioItemId = `${story.id}_para_${ctrl.activeAudioParaIdx}`;
  const isAudioBarPlaying =
    ctrl.playbackSnapshot.activeItemId === activeAudioItemId &&
    ctrl.playbackSnapshot.status === "playing";
  const isAudioBarLoading =
    ctrl.playbackSnapshot.activeItemId === activeAudioItemId &&
    ctrl.playbackSnapshot.status === "loading";
  const isAudioBarPaused =
    !isAudioBarPlaying && !isAudioBarLoading && ctrl.pausedParaIdx === ctrl.activeAudioParaIdx;

  const visibleParagraphs =
    ctrl.viewMode === "paged"
      ? ctrl.alignedParagraphs.slice(ctrl.currentParaIdx, ctrl.currentParaIdx + 1)
      : ctrl.alignedParagraphs;

  const isOnFirstPage = ctrl.viewMode === "full" || ctrl.currentParaIdx === 0;
  const isOnLastPage =
    ctrl.viewMode === "full" || ctrl.currentParaIdx >= ctrl.alignedParagraphs.length - 1;

  const openExercises = () => {
    triggerSelectionHaptic();
    ctrl.stopAudio();
    router.push({ pathname: "/reading/exercises/[id]", params: { id: story.id } });
  };

  const storyTitle = story.titleNl || story.titleSuraytLat;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <ScreenTopBar
        layout="two-tier"
        centered
        kicker={`QËRYONO ${story.sourceSection}`}
        title={isOnFirstPage ? undefined : storyTitle}
        onBack={handleBack}
        right={
          story.glossary.length > 0 || story.exercises.length > 0 ? (
            <>
              {story.glossary.length > 0 && (
                <Pill
                  label={String(story.glossary.length)}
                  size="sm"
                  tone="primary"
                  bordered
                  haptic
                  hitSlop={PILL_ROW_HIT_SLOP}
                  onPress={() => ctrl.openGlossary(null, null)}
                  leadingIcon={<BookOpen size={13} color={theme.primaryText} />}
                  accessibilityLabel="Open woordenlijst"
                />
              )}
              {story.exercises.length > 0 && (
                <Pill
                  label="Oefenen"
                  size="sm"
                  tone="elevated"
                  bordered
                  hitSlop={PILL_ROW_HIT_SLOP}
                  onPress={openExercises}
                  leadingIcon={<ClipboardList size={13} color={theme.textSecondary} />}
                  accessibilityLabel="Open oefeningen"
                />
              )}
            </>
          ) : undefined
        }
      />

      <ReadingStoryControls
        scriptMode={ctrl.scriptMode}
        viewMode={ctrl.viewMode}
        hasAnyNlTranslation={ctrl.hasAnyNlTranslation}
        showAllTranslations={ctrl.showAllTranslations}
        onChangeScriptMode={ctrl.updateScriptMode}
        onToggleViewMode={() => ctrl.updateViewMode(ctrl.viewMode === "paged" ? "full" : "paged")}
        onToggleShowAllTranslations={() => ctrl.setShowAllTranslations((prev) => !prev)}
      />

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: hasStoryAudio ? 24 : Math.max(insets.bottom + 28, 42) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {isOnFirstPage && (
          <SurfaceCard tone="elevated" padding="md" style={styles.storyHeaderCard}>
            {Boolean(story.titleSuraytSerto) && (
              <Text style={[styles.storyHeaderSerto, { color: theme.textPrimary }]}>
                {padSertoText(cleanSertoDisplay(story.titleSuraytSerto))}
              </Text>
            )}
            <Text style={[styles.storyHeaderLat, { color: theme.textPrimary }]}>
              {story.titleSuraytLat}
            </Text>
            {Boolean(story.titleNl) && (
              <Text style={[styles.storyHeaderNl, { color: theme.textSecondary }]}>
                {story.titleNl}
              </Text>
            )}
            <Text style={[styles.storyHint, { color: theme.textMuted }]}>
              {story.glossary.length > 0
                ? "Tik op gekleurde woorden in Serto of Latijn voor directe Nederlandse uitleg (Fušoqe)."
                : "Lees op eigen tempo in Serto en Latijns schrift."}
            </Text>
          </SurfaceCard>
        )}

        {visibleParagraphs.map(({ pIdx, para, sentences }) => {
          const paraAudioId = `${story.id}_para_${pIdx}`;
          const isThisParaPlaying =
            ctrl.playbackSnapshot.activeItemId === paraAudioId &&
            (ctrl.playbackSnapshot.status === "playing" ||
              ctrl.playbackSnapshot.status === "loading");
          const isThisParaPaused = !isThisParaPlaying && ctrl.pausedParaIdx === pIdx;

          return (
            <ReadingParagraphCard
              key={`${story.id}_p_${pIdx}`}
              paragraphIndex={pIdx}
              totalParagraphs={ctrl.alignedParagraphs.length}
              paragraph={para}
              sentences={sentences}
              scriptMode={ctrl.scriptMode}
              glossaryByNum={ctrl.glossaryByNum}
              isPlaying={isThisParaPlaying}
              isPaused={isThisParaPaused}
              showAllTranslations={ctrl.showAllTranslations}
              revealedSentNl={ctrl.revealedSentNl[pIdx]}
              peekedSentences={ctrl.peekedSentences[pIdx]}
              onPlayAudio={ctrl.playParagraphAudio}
              onOpenParagraphGlossary={ctrl.openParagraphGlossary}
              onPressGlossaryWord={ctrl.openGlossary}
              onToggleSentenceNl={ctrl.toggleSentenceNl}
              onToggleSentencePeek={ctrl.toggleSentencePeek}
            />
          );
        })}

        {ctrl.viewMode === "paged" && ctrl.alignedParagraphs.length > 1 && (
          <ReadingPaginationBar
            currentIndex={ctrl.currentParaIdx}
            total={ctrl.alignedParagraphs.length}
            hasExercises={story.exercises.length > 0}
            onPrev={() => ctrl.goToParagraph(ctrl.currentParaIdx - 1)}
            onNext={() => ctrl.goToParagraph(ctrl.currentParaIdx + 1)}
            onOpenExercises={openExercises}
          />
        )}

        {isOnLastPage && (Boolean(story.authorLat) || Boolean(story.authorSerto)) && (
          <View style={styles.colophon}>
            <Text style={[styles.colophonLabel, { color: theme.textMuted }]}>Auteur</Text>
            {Boolean(story.authorSerto) && (
              <Text style={[styles.colophonSerto, { color: theme.textSecondary }]}>
                {padSertoText(cleanSertoDisplay(story.authorSerto))}
              </Text>
            )}
            {Boolean(story.authorLat) && (
              <Text style={[styles.colophonLat, { color: theme.textSecondary }]}>
                {story.authorLat}
              </Text>
            )}
          </View>
        )}

        {isOnLastPage && (
          <View>
            <SuryoyeButton
              label={ctrl.isCompleted ? "Gelezen" : "Markeer als gelezen"}
              accessibilityHint={ctrl.isCompleted ? "Tik om dit ongedaan te maken" : undefined}
              variant={ctrl.isCompleted ? "growth" : "secondary"}
              onPress={ctrl.handleToggleCompleted}
              icon={ctrl.isCompleted ? CheckCircle2 : Circle}
            />
            <View accessibilityLiveRegion="polite">
              {ctrl.rewardXp > 0 && (
                <View testID="reading-reward" onLayout={revealReward} style={styles.reward}>
                  <Pill
                    label={`+${ctrl.rewardXp} XP voor eerste keer lezen`}
                    tone="olive"
                    size="md"
                  />
                  {activeToday && (
                    <View style={styles.activeTodayRow}>
                      <Flame size={14} color={theme.oliveText} strokeWidth={2.2} />
                      <Text style={[styles.activeTodayText, { color: theme.oliveText }]}>
                        {activeToday}
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </View>
          </View>
        )}
      </ScrollView>

      {hasStoryAudio && (
        <ReadingAudioBar
          activeParagraphIndex={ctrl.activeAudioParaIdx}
          totalParagraphs={ctrl.alignedParagraphs.length}
          hasPrevAudio={currentAudioPos > 0}
          hasNextAudio={currentAudioPos >= 0 && currentAudioPos < ctrl.audioParaIndices.length - 1}
          isPlaying={isAudioBarPlaying}
          isPaused={isAudioBarPaused}
          isLoading={isAudioBarLoading}
          playbackRate={ctrl.playbackRate}
          onTogglePlay={() => ctrl.playParagraphAudio(ctrl.activeAudioParaIdx)}
          onPrevAudio={() => {
            if (currentAudioPos > 0) {
              ctrl.playParagraphAudio(ctrl.audioParaIndices[currentAudioPos - 1]);
            }
          }}
          onNextAudio={() => {
            if (currentAudioPos >= 0 && currentAudioPos < ctrl.audioParaIndices.length - 1) {
              ctrl.playParagraphAudio(ctrl.audioParaIndices[currentAudioPos + 1]);
            }
          }}
          onToggleSpeed={ctrl.handleToggleSpeed}
        />
      )}

      <ReadingGlossarySheet
        visible={ctrl.glossaryOpen}
        storyId={story.id}
        glossary={story.glossary}
        selectedItem={ctrl.selectedGlossary}
        activeParagraphNums={ctrl.activeParaNums}
        audioIndex={ctrl.audioIndex}
        onSelectItem={ctrl.setSelectedGlossary}
        onClose={ctrl.closeGlossary}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: {
    ...centeredContentStyle,
    paddingHorizontal: 16,
    paddingTop: 4,
    gap: 14,
  },
  storyHeaderCard: {
    gap: 6,
  },
  storyHeaderSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 24,
    lineHeight: 40,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  storyHeaderLat: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 17 },
  storyHeaderNl: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14 },
  storyHint: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, marginTop: 2, lineHeight: 17 },
  colophon: { alignItems: "flex-end", paddingHorizontal: 4, paddingTop: 4, gap: 2 },
  colophonLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  colophonSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 18,
    lineHeight: 30,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  reward: { alignItems: "center", gap: 8, paddingTop: 12 },
  activeTodayRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  activeTodayText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 16,
    flexShrink: 1,
  },
  colophonLat: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12.5 },
});
