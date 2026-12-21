import React, { useCallback, useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Bookmark, PenTool, Volume2, X } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { AlphabetLetterItem } from "../../../core/db/repositories";
import { suraytAudio } from "../../../engine/audio";
import { useAudioPlaybackState } from "../../../engine/useAudioPlaybackState";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import {
  buildLetterJoiningForms,
  getCardAudioTarget,
  getLetterContrastTwin,
  getLetterFormCountLabelNl,
  getLetterPronunciationNoteNl,
  getLetterSoundSummaryNl,
  getLinkedVariants,
  getParentBaseLetter,
} from "../model/alphabetHubModel";
import { JoiningFormsSection } from "./JoiningFormsSection";
import { LetterPronunciationSection } from "./LetterPronunciationSection";

interface LetterDetailModalProps {
  letter: AlphabetLetterItem | null;
  allLetters: readonly AlphabetLetterItem[];
  isSaved?: boolean;
  onToggleSave?: (letterId: string) => void;
  onSelectLetter: (letter: AlphabetLetterItem) => void;
  onOpenWrite?: (letter: AlphabetLetterItem) => void;
  onOpenVowelsTab?: () => void;
  onClose: () => void;
}

/**
 * Reference-first bottom-sheet detail modal for a Surayt alphabet letter.
 * - Compact hero row + audio button puts JoiningFormsSection immediately above the fold.
 * - Letter-level Bookmark toggle lives in the modal header next to Close.
 * - Delegates sound explanation, examples, and secondary speaking mirror to LetterPronunciationSection.
 */
export const LetterDetailModal: React.FC<LetterDetailModalProps> = ({
  letter,
  allLetters,
  isSaved = false,
  onToggleSave,
  onSelectLetter,
  onOpenWrite,
  onOpenVowelsTab,
  onClose,
}) => {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();
  const audioState = useAudioPlaybackState();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const letterId = letter?.id ?? null;

  useEffect(() => {
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
    suraytAudio.stop();
    return () => {
      suraytAudio.stop();
    };
  }, [letterId]);

  const handleClose = useCallback(() => {
    suraytAudio.stop();
    onClose();
  }, [onClose]);

  if (!letter) return null;

  const joiningModel = buildLetterJoiningForms(letter);
  const formCountLabel = getLetterFormCountLabelNl(letter);
  const soundSummary = getLetterSoundSummaryNl(letter);
  const pronunciationNote = getLetterPronunciationNoteNl(letter);
  const contrastTwin = getLetterContrastTwin(letter.orderSyriac);
  const audioTarget = getCardAudioTarget(letter);

  const isHeroLoading =
    Boolean(audioTarget) &&
    audioState.activeItemId === audioTarget?.itemKey &&
    audioState.status === "loading";
  const isHeroPlaying =
    Boolean(audioTarget) &&
    audioState.activeItemId === audioTarget?.itemKey &&
    audioState.status === "playing";
  const hasHeroError =
    Boolean(audioTarget) &&
    audioState.errorItemId === audioTarget?.itemKey &&
    audioState.status === "error";

  const parentBase = getParentBaseLetter(letter, allLetters);
  const familyRoot = parentBase ?? letter;
  const familyVariants = getLinkedVariants(familyRoot, allLetters);
  const familyMembers = familyVariants.length > 0 ? [familyRoot, ...familyVariants] : [];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleClose}
          accessibilityRole="button"
          accessibilityLabel="Sluit letterdetails"
        />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              paddingBottom: Math.max(18, insets.bottom + 10),
            },
          ]}
        >
          <View style={styles.headerRow}>
            <View style={styles.headerMeta}>
              <Text
                style={[styles.letterName, { color: theme.textPrimary }]}
                accessibilityRole="header"
              >
                {letter.nameLat}
              </Text>
              <Text style={[styles.letterSub, { color: theme.textSecondary }]}>{soundSummary}</Text>
            </View>

            <View style={styles.headerActions}>
              {onToggleSave && (
                <Pressable
                  onPress={() => onToggleSave(letter.id)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSaved }}
                  accessibilityLabel={
                    isSaved ? "Verwijder uit bewaarde letters" : "Bewaar letter in naslag"
                  }
                  style={[
                    styles.bookmarkBtn,
                    {
                      backgroundColor: isSaved ? theme.primarySoft : theme.surface,
                      borderColor: isSaved ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <Bookmark
                    size={17}
                    color={isSaved ? theme.primaryText : theme.textSecondary}
                    fill={isSaved ? theme.primary : "none"}
                  />
                </Pressable>
              )}
              <Pressable
                onPress={handleClose}
                hitSlop={10}
                style={styles.closeBtn}
                accessibilityRole="button"
                accessibilityLabel="Sluiten"
              >
                <X size={22} color={theme.textSecondary} />
              </Pressable>
            </View>
          </View>

          {familyMembers.length > 1 && (
            <View style={styles.familyRow}>
              {familyMembers.map((member) => {
                const isActive = member.id === letter.id;
                return (
                  <Pressable
                    key={member.id}
                    onPress={() => {
                      Haptics.selectionAsync();
                      onSelectLetter(member);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isActive }}
                    accessibilityLabel={`Bekijk ${member.nameLat}, klank ${member.latinChar}`}
                    style={[
                      styles.familyChip,
                      {
                        backgroundColor: isActive ? theme.primary : theme.surface,
                        borderColor: isActive ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.familySerto,
                        { color: isActive ? "#FFFFFF" : theme.textPrimary },
                      ]}
                    >
                      {padSertoText(member.sertoIsolated)}
                    </Text>
                    <Text
                      style={[
                        styles.familyLabel,
                        { color: isActive ? "#FFFFFF" : theme.textSecondary },
                      ]}
                    >
                      {member.latinChar}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          <ScrollView
            ref={scrollViewRef}
            showsVerticalScrollIndicator
            nestedScrollEnabled
            contentContainerStyle={[
              styles.scrollBody,
              { paddingBottom: Math.max(24, insets.bottom + 16) },
            ]}
          >
            <View
              style={[
                styles.heroCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={styles.heroTopRow}>
                <Text style={[styles.heroGlyph, { color: theme.primaryText }]}>
                  {padSertoText(letter.sertoIsolated)}
                </Text>

                <View style={styles.heroRight}>
                  <View style={styles.badgeRow}>
                    <View
                      style={[
                        styles.infoBadge,
                        {
                          backgroundColor: joiningModel.isRightOnly
                            ? theme.terracottaSoft
                            : theme.oliveSoft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.infoBadgeText,
                          {
                            color: joiningModel.isRightOnly
                              ? theme.terracottaText
                              : theme.oliveText,
                          },
                        ]}
                      >
                        {joiningModel.isRightOnly
                          ? `${formCountLabel} (alleen rechts)`
                          : `${formCountLabel} (beide kanten)`}
                      </Text>
                    </View>
                    {letter.isBegadkefat && (
                      <View style={[styles.infoBadge, { backgroundColor: theme.goldSoft }]}>
                        <Text style={[styles.infoBadgeText, { color: theme.textPrimary }]}>
                          Hard en zacht paar
                        </Text>
                      </View>
                    )}
                  </View>

                  {audioTarget ? (
                    <Pressable
                      onPress={() => {
                        Haptics.selectionAsync();
                        suraytAudio.togglePronunciation(
                          audioTarget.itemKey,
                          audioTarget.audioUrl,
                          1.0,
                          audioTarget.audioAltUrl
                        );
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={audioTarget.accessibilityLabelNl}
                      accessibilityState={{ busy: isHeroLoading }}
                      style={({ pressed }) => [
                        styles.listenButton,
                        {
                          backgroundColor: isHeroPlaying ? theme.olive : theme.primary,
                          opacity: pressed ? 0.85 : 1,
                        },
                      ]}
                    >
                      {isHeroLoading ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Volume2 size={16} color="#FFFFFF" />
                      )}
                      <Text style={styles.listenButtonText} numberOfLines={1}>
                        {audioTarget.buttonLabelNl}
                      </Text>
                    </Pressable>
                  ) : (
                    <Text style={[styles.noAudioHeroNote, { color: theme.textMuted }]}>
                      Geen losse audio-opname beschikbaar.
                    </Text>
                  )}

                  {onOpenWrite && (
                    <Pressable
                      onPress={() => {
                        Haptics.selectionAsync();
                        suraytAudio.stop();
                        onOpenWrite(letter);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Schrijf de letter ${letter.nameLat}`}
                      style={({ pressed }) => [
                        styles.writeButton,
                        {
                          backgroundColor: theme.surfaceElevated,
                          borderColor: theme.primary,
                          opacity: pressed ? 0.85 : 1,
                        },
                      ]}
                    >
                      <PenTool size={15} color={theme.primaryText} />
                      <Text
                        style={[styles.writeButtonText, { color: theme.primaryText }]}
                        numberOfLines={1}
                      >
                        Schrijf deze letter
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>

              {hasHeroError && (
                <Text
                  style={[styles.audioErrorBanner, { color: theme.errorText }]}
                  accessibilityLiveRegion="polite"
                >
                  Audio niet beschikbaar (controleer je internetverbinding)
                </Text>
              )}
            </View>

            <JoiningFormsSection model={joiningModel} showIntro={false} />

            <LetterPronunciationSection
              letter={letter}
              allLetters={allLetters}
              pronunciationNote={pronunciationNote}
              contrastTwin={contrastTwin}
              audioState={audioState}
              onSelectLetter={onSelectLetter}
              onOpenVowelsTab={onOpenVowelsTab}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.48)",
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "90%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    paddingTop: 16,
    paddingHorizontal: 18,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 10,
    gap: 10,
  },
  headerMeta: {
    flex: 1,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  bookmarkBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtn: {
    padding: 4,
  },
  letterName: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 20,
  },
  letterSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 2,
  },
  familyRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  familyChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  familySerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 22,
    lineHeight: 34,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  familyLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  scrollBody: {
    paddingTop: 2,
  },
  heroCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  heroGlyph: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 44,
    lineHeight: 64,
    paddingHorizontal: 10,
    includeFontPadding: true,
    writingDirection: "rtl",
    minWidth: 64,
    textAlign: "center",
  },
  heroRight: {
    flex: 1,
    gap: 8,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  infoBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  infoBadgeText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
  listenButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 11,
  },
  listenButtonText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    color: "#FFFFFF",
    flexShrink: 1,
  },
  writeButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1.5,
  },
  writeButtonText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    flexShrink: 1,
  },
  audioErrorBanner: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    textAlign: "center",
    marginTop: 6,
  },
  noAudioHeroNote: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
});
