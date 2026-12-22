import type React from "react";
import { useRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, BookOpen, CheckCircle2, Circle, ClipboardList } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { suraytAudio } from "../../engine/audio";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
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
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { id } = useLocalSearchParams<{ id: string }>();

  const ctrl = useReadingDetailController(id, scrollRef);

  if (!ctrl.story) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top"]}
      >
        <View style={styles.emptyWrap}>
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            Leestekst niet gevonden.
          </Text>
          <Pressable
            onPress={() => router.back()}
            style={[styles.backPill, { backgroundColor: theme.primary }]}
          >
            <Text style={styles.backPillText}>Terug</Text>
          </Pressable>
        </View>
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
    Haptics.selectionAsync();
    suraytAudio.stop();
    router.push(`/reading/exercises/${story.id}` as any);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <View style={[styles.topBar, { borderBottomColor: theme.border }]}>
        <View style={styles.topBarInner}>
          <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Terug">
            <ArrowLeft size={22} color={theme.textPrimary} />
          </Pressable>
          <View style={styles.headerMeta}>
            <Text style={[styles.kicker, { color: theme.primaryText }]}>
              QËRYONO {story.sourceSection}
            </Text>
            <Text style={[styles.headerTitle, { color: theme.textPrimary }]} numberOfLines={1}>
              {story.titleNl || story.titleSuraytLat}
            </Text>
          </View>
          <View style={styles.headerActions}>
            {story.glossary.length > 0 && (
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync();
                  ctrl.openGlossary(null, null);
                }}
                style={[
                  styles.headerChipBtn,
                  { backgroundColor: theme.primarySoft, borderColor: theme.primary },
                ]}
                accessibilityLabel="Open woordenlijst"
              >
                <BookOpen size={13} color={theme.primaryText} />
                <Text style={[styles.headerChipText, { color: theme.primaryText }]}>
                  {story.glossary.length}
                </Text>
              </Pressable>
            )}
            {story.exercises.length > 0 && (
              <Pressable
                onPress={openExercises}
                style={[
                  styles.headerChipBtn,
                  { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                ]}
                accessibilityLabel="Open oefeningen"
              >
                <ClipboardList size={13} color={theme.textPrimary} />
                <Text style={[styles.headerChipText, { color: theme.textPrimary }]}>Oefenen</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>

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
          <View
            style={[
              styles.storyHeaderCard,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            {Boolean(story.titleSuraytSerto) && (
              <Text style={[styles.storyHeaderSerto, { color: theme.textPrimary }]}>
                {padSertoText(story.titleSuraytSerto)}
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
          </View>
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
              revealedSentNl={ctrl.revealedSentNl}
              peekedSentences={ctrl.peekedSentences}
              onPlayAudio={() => ctrl.playParagraphAudio(pIdx)}
              onOpenParagraphGlossary={(paraNums) => ctrl.openGlossary(null, paraNums)}
              onPressGlossaryWord={(gItem, paraNums) => ctrl.openGlossary(gItem, paraNums)}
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
                {padSertoText(story.authorSerto)}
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
          <Pressable
            onPress={ctrl.handleToggleCompleted}
            style={[
              styles.completeBtn,
              {
                backgroundColor: ctrl.isCompleted ? theme.oliveSoft : theme.surfaceElevated,
                borderColor: ctrl.isCompleted ? theme.olive : theme.border,
              },
            ]}
          >
            {ctrl.isCompleted ? (
              <CheckCircle2 size={18} color={theme.oliveText} />
            ) : (
              <Circle size={18} color={theme.textMuted} />
            )}
            <Text
              style={[
                styles.completeBtnText,
                { color: ctrl.isCompleted ? theme.oliveText : theme.textPrimary },
              ]}
            >
              {ctrl.isCompleted
                ? "Verhaal gelezen (tik om te wijzigen)"
                : "Markeer verhaal als gelezen"}
            </Text>
          </Pressable>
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
  topBar: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topBarInner: {
    ...centeredContentStyle,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  headerMeta: { flex: 1, minWidth: 0 },
  kicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  headerTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15, marginTop: 1 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 6 },
  headerChipBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  headerChipText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11.5 },
  scrollContent: {
    ...centeredContentStyle,
    paddingHorizontal: 16,
    paddingTop: 4,
    gap: 14,
  },
  storyHeaderCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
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
  colophonLat: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12.5 },
  completeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  completeBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13.5 },
  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
  emptyText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14 },
  backPill: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  backPillText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13, color: "#FFFFFF" },
});
