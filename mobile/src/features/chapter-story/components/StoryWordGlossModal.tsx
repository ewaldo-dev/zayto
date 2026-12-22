import React from "react";
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Volume2, X } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import type { StoryWordGloss } from "../../../core/db/repositories";
import { suraytAudio } from "../../../engine/audio";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import type { ActiveGlossModalState } from "../hooks/useChapterStoryController";

interface StoryWordGlossModalProps {
  modalState: ActiveGlossModalState | null;
  onClose: () => void;
}

/**
 * Compact bottom sheet showing direct Dutch translation, Serto/Latin forms,
 * and pronunciation audio for tapped words or a sentence's linked words (1C-2).
 */
export const StoryWordGlossModal: React.FC<StoryWordGlossModalProps> = ({
  modalState,
  onClose,
}) => {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();

  const selected = modalState?.selectedGloss ?? null;
  const listItems = modalState?.sentenceGlosses ?? [];

  const handlePlayWord = (gloss: StoryWordGloss) => {
    if (!gloss.audioUrl) return;
    Haptics.selectionAsync();
    void suraytAudio.playPronunciation(`story_gloss_${gloss.wordId}`, gloss.audioUrl);
  };

  return (
    <Modal
      visible={modalState !== null}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <Pressable
          style={styles.dismissArea}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Sluit woorduitleg"
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              paddingBottom: Math.max(insets.bottom + 18, 26),
            },
          ]}
        >
          <View style={styles.handleWrap}>
            <View style={[styles.handle, { backgroundColor: theme.border }]} />
          </View>

          <View style={styles.headerRow}>
            <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
              {selected ? "Woorduitleg" : "Woorden in deze zin"}
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Sluiten"
              style={[styles.closeBtn, { backgroundColor: theme.surface }]}
            >
              <X size={18} color={theme.textSecondary} />
            </Pressable>
          </View>

          {selected ? (
            <View
              style={[
                styles.singleCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={styles.singleTopRow}>
                <View style={styles.singleMeta}>
                  {Boolean(selected.suraytSerto) && (
                    <Text style={[styles.singleSerto, { color: theme.textPrimary }]}>
                      {padSertoText(cleanSertoDisplay(selected.suraytSerto))}
                    </Text>
                  )}
                  <Text style={[styles.singleLat, { color: theme.textSecondary }]}>
                    {cleanLatinDisplay(selected.suraytLat)}
                  </Text>
                </View>
                {selected.audioUrl && (
                  <Pressable
                    onPress={() => handlePlayWord(selected)}
                    accessibilityRole="button"
                    accessibilityLabel={`Beluister ${cleanLatinDisplay(selected.suraytLat)}`}
                    style={[styles.audioPill, { backgroundColor: theme.primarySoft }]}
                  >
                    <Volume2 size={16} color={theme.primaryText} />
                    <Text style={[styles.audioPillText, { color: theme.primaryText }]}>
                      Beluister
                    </Text>
                  </Pressable>
                )}
              </View>

              <Text style={[styles.singleNl, { color: theme.textPrimary }]}>
                {selected.translationNl}
              </Text>
              {Boolean(selected.partOfSpeech) && (
                <Text style={[styles.posTag, { color: theme.textMuted }]}>
                  {selected.partOfSpeech}
                </Text>
              )}
            </View>
          ) : (
            <FlatList
              data={listItems}
              keyExtractor={(item) => item.wordId}
              style={styles.list}
              showsVerticalScrollIndicator
              renderItem={({ item }) => (
                <View style={[styles.wordRow, { borderBottomColor: theme.border }]}>
                  <View style={styles.wordRowText}>
                    <Text style={[styles.rowNl, { color: theme.textPrimary }]}>
                      {item.translationNl}
                    </Text>
                    <Text style={[styles.rowLat, { color: theme.textSecondary }]}>
                      {cleanLatinDisplay(item.suraytLat)}
                    </Text>
                  </View>
                  {Boolean(item.suraytSerto) && (
                    <Text style={[styles.rowSerto, { color: theme.textPrimary }]}>
                      {padSertoText(cleanSertoDisplay(item.suraytSerto))}
                    </Text>
                  )}
                  {item.audioUrl && (
                    <Pressable
                      onPress={() => handlePlayWord(item)}
                      hitSlop={6}
                      accessibilityRole="button"
                      accessibilityLabel={`Beluister ${cleanLatinDisplay(item.suraytLat)}`}
                      style={[styles.rowAudioBtn, { backgroundColor: theme.primarySoft }]}
                    >
                      <Volume2 size={15} color={theme.primaryText} />
                    </Pressable>
                  )}
                </View>
              )}
            />
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    justifyContent: "flex-end",
  },
  dismissArea: { flex: 1 },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: "76%",
  },
  handleWrap: { alignItems: "center", paddingBottom: 12 },
  handle: { width: 38, height: 4, borderRadius: 2 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  headerTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 17 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  singleCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  singleTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  singleMeta: { flex: 1, gap: 2 },
  singleSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 26,
    lineHeight: 42,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "left",
  },
  singleLat: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14 },
  audioPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  audioPillText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12.5 },
  singleNl: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 16, marginTop: 4 },
  posTag: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12 },
  list: { flexGrow: 0 },
  wordRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  wordRowText: { flex: 1 },
  rowNl: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  rowLat: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, marginTop: 2 },
  rowSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 20,
    lineHeight: 34,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  rowAudioBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
});
