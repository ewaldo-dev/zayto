import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { History, Send, X } from "lucide-react-native";
import { useKeyboardHeight } from "../../../hooks/useKeyboardHeight";
import { useSuryoyeTheme } from "../../../theme/colors";
import { RADII } from "../../../theme/tokens";
import { SURAYT_FONTS } from "../../../theme/typography";
import {
  FEEDBACK_CATEGORY_OPTIONS,
  FeedbackCategory,
  FeedbackSubmitResult,
} from "../model/feedbackTypes";
import { FeedbackConfirmationView } from "./FeedbackConfirmationView";

export interface FeedbackFormPayload {
  category: FeedbackCategory;
  message: string;
  includeScreenshot: boolean;
  includeActivityTrail: boolean;
}

interface FeedbackSheetModalProps {
  visible: boolean;
  sessionKey: number;
  screenshotUri: string | null;
  routeLabel: string;
  submitting: boolean;
  submitResult: FeedbackSubmitResult | null;
  onClose: () => void;
  onRetryError: () => void;
  onSubmit: (payload: FeedbackFormPayload) => void;
}

interface FeedbackFormContentProps {
  screenshotUri: string | null;
  routeLabel: string;
  submitting: boolean;
  bottomSafePad: number;
  onSubmit: (payload: FeedbackFormPayload) => void;
}

function FeedbackFormContent({
  screenshotUri,
  routeLabel,
  submitting,
  bottomSafePad,
  onSubmit,
}: FeedbackFormContentProps) {
  const theme = useSuryoyeTheme();
  const [category, setCategory] = useState<FeedbackCategory>("bug");
  const [message, setMessage] = useState("");
  const [includeScreenshot, setIncludeScreenshot] = useState(Boolean(screenshotUri));
  const [includeActivityTrail, setIncludeActivityTrail] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);

  const canSubmit = message.trim().length >= 3 && !submitting;

  const handleSubmit = () => {
    if (!canSubmit) return;
    Keyboard.dismiss();
    onSubmit({
      category,
      message: message.trim(),
      includeScreenshot: Boolean(screenshotUri) && includeScreenshot,
      includeActivityTrail,
    });
  };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.formContent, { paddingBottom: bottomSafePad }]}
    >
      <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>Waar gaat het over?</Text>
      <View style={styles.chipRow}>
        {FEEDBACK_CATEGORY_OPTIONS.map((opt) => {
          const selected = category === opt.id;
          return (
            <Pressable
              key={opt.id}
              onPress={() => setCategory(opt.id)}
              disabled={submitting}
              style={[
                styles.chip,
                {
                  backgroundColor: selected ? theme.primary : theme.surface,
                  borderColor: selected ? theme.primary : theme.border,
                },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <Text
                style={[styles.chipText, { color: selected ? theme.onPrimary : theme.textPrimary }]}
              >
                {opt.labelNl}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.descriptionGroup}>
        <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>Omschrijving</Text>
        <Text style={[styles.piiWarning, { color: theme.textSecondary }]}>
          Deel geen naam, e-mailadres of andere persoonsgegevens. Ben je jonger dan 16 jaar? Vraag
          eerst toestemming aan een ouder of verzorger.
        </Text>
        <View
          style={[styles.textAreaRing, inputFocused && { backgroundColor: theme.inputFocusRing }]}
        >
          <TextInput
            value={message}
            onChangeText={setMessage}
            onFocus={() => setInputFocused(true)}
            onBlur={() => setInputFocused(false)}
            editable={!submitting}
            placeholder="Vertel kort wat er niet klopt of beter kan"
            placeholderTextColor={theme.textMuted}
            accessibilityHint="Deel geen persoonsgegevens."
            multiline
            maxLength={1000}
            textAlignVertical="top"
            style={[
              styles.textArea,
              {
                backgroundColor: theme.surfaceElevated,
                color: theme.textPrimary,
                borderColor: inputFocused ? theme.olive : theme.inputBorder,
              },
            ]}
          />
        </View>
      </View>

      {screenshotUri ? (
        <View
          style={[
            styles.screenshotCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Image
            source={{ uri: screenshotUri }}
            style={[styles.screenshotThumb, !includeScreenshot && styles.screenshotThumbDimmed]}
            resizeMode="cover"
          />
          <View style={styles.screenshotMeta}>
            <Text style={[styles.screenshotTitle, { color: theme.textPrimary }]}>
              Screenshot meesturen
            </Text>
            <Text style={[styles.screenshotSub, { color: theme.textMuted }]}>
              Scherm: {routeLabel}
            </Text>
          </View>
          <Switch
            value={includeScreenshot}
            onValueChange={setIncludeScreenshot}
            disabled={submitting}
            trackColor={{ false: theme.border, true: theme.primary }}
            thumbColor={theme.onPrimary}
          />
        </View>
      ) : null}

      <View
        style={[styles.consentCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        <View style={[styles.consentIconWrap, { backgroundColor: theme.primarySoft }]}>
          <History size={18} color={theme.primaryText} />
        </View>
        <View style={styles.screenshotMeta}>
          <Text style={[styles.screenshotTitle, { color: theme.textPrimary }]}>
            Laatste schermen en acties meesturen
          </Text>
          <Text style={[styles.screenshotSub, { color: theme.textMuted }]}>
            Helpt om fouten sneller op te lossen
          </Text>
        </View>
        <Switch
          value={includeActivityTrail}
          onValueChange={setIncludeActivityTrail}
          disabled={submitting}
          trackColor={{ false: theme.border, true: theme.primary }}
          thumbColor={theme.onPrimary}
        />
      </View>

      <Text style={[styles.privacyHint, { color: theme.textMuted }]}>
        App-versie, toesteltype en de naam van het huidige scherm (inclusief actieve les) worden
        altijd als tekst meegestuurd, nooit automatisch een screenshot.
      </Text>

      <Pressable
        onPress={handleSubmit}
        disabled={!canSubmit}
        style={[styles.primaryBtn, { backgroundColor: canSubmit ? theme.primary : theme.border }]}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canSubmit }}
      >
        {submitting ? (
          <ActivityIndicator size="small" color={theme.onPrimary} />
        ) : (
          <View style={styles.primaryBtnInner}>
            <Send size={16} color={canSubmit ? theme.onPrimary : theme.textSecondary} />
            <Text
              style={[
                styles.primaryBtnText,
                { color: canSubmit ? theme.onPrimary : theme.textSecondary },
              ]}
            >
              Verstuur feedback
            </Text>
          </View>
        )}
      </Pressable>
    </ScrollView>
  );
}

/**
 * Dutch in-app feedback modal with category chips, screenshot preview toggle,
 * keyboard-safe layout, and immediate offline/online confirmation state.
 */
export function FeedbackSheetModal({
  visible,
  sessionKey,
  screenshotUri,
  routeLabel,
  submitting,
  submitResult,
  onClose,
  onRetryError,
  onSubmit,
}: FeedbackSheetModalProps) {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();
  const { keyboardHeightSv, onContainerLayout, containerRef, rootRef } = useKeyboardHeight({
    insideModal: true,
  });
  const bottomSafePad = Math.max(insets.bottom, 16) + 12;

  const animatedBottomStyle = useAnimatedStyle(() => ({
    paddingBottom: keyboardHeightSv.value,
  }));

  const handleRequestClose = () => {
    if (submitting) return;
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleRequestClose}
      statusBarTranslucent
    >
      <View
        ref={rootRef}
        collapsable={false}
        style={[styles.backdrop, { backgroundColor: theme.sheetBackdrop }]}
        onLayout={onContainerLayout}
      >
        <Pressable
          style={styles.backdropDismiss}
          onPress={handleRequestClose}
          disabled={submitting}
        />
        <Animated.View
          ref={containerRef}
          collapsable={false}
          style={[
            styles.sheetContainer,
            {
              backgroundColor: theme.background,
              borderColor: theme.border,
              marginTop: Math.max(insets.top, 24),
            },
            animatedBottomStyle,
          ]}
        >
          <View style={[styles.dragHandle, { backgroundColor: theme.sheetHandle }]} />
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>Feedback versturen</Text>
            <Pressable
              onPress={handleRequestClose}
              disabled={submitting}
              hitSlop={10}
              style={[
                styles.closeButton,
                { backgroundColor: theme.surface, opacity: submitting ? 0.45 : 1 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Sluit feedbackvenster"
              accessibilityState={{ disabled: submitting }}
            >
              <X size={18} color={theme.textSecondary} />
            </Pressable>
          </View>

          {submitResult ? (
            <FeedbackConfirmationView
              submitResult={submitResult}
              bottomSafePad={bottomSafePad}
              onClose={onClose}
              onRetry={onRetryError}
            />
          ) : (
            <FeedbackFormContent
              key={sessionKey}
              screenshotUri={screenshotUri}
              routeLabel={routeLabel}
              submitting={submitting}
              bottomSafePad={bottomSafePad}
              onSubmit={onSubmit}
            />
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdropDismiss: {
    flex: 1,
  },
  sheetContainer: {
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    borderTopLeftRadius: RADII.sheetTop,
    borderTopRightRadius: RADII.sheetTop,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingTop: 10,
    paddingHorizontal: 18,
    maxHeight: "88%",
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: RADII.pill,
    alignSelf: "center",
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 19,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  formContent: {
    paddingBottom: 24,
    gap: 12,
  },
  sectionLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  descriptionGroup: {
    gap: 6,
  },
  textAreaRing: {
    borderRadius: RADII.inner + 3,
    padding: 3,
    marginHorizontal: -3,
  },
  textArea: {
    minHeight: 96,
    maxHeight: 160,
    borderWidth: 1.5,
    borderRadius: RADII.inner,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
  },
  piiWarning: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  screenshotCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  consentCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  consentIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  screenshotThumb: {
    width: 44,
    height: 62,
    borderRadius: 6,
    backgroundColor: "#000000",
  },
  screenshotThumbDimmed: {
    opacity: 0.35,
  },
  screenshotMeta: {
    flex: 1,
    gap: 2,
  },
  screenshotTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  screenshotSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
  privacyHint: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  primaryBtn: {
    width: "100%",
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  primaryBtnInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  primaryBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
  },
});
