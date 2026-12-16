import React, { useEffect, useState } from "react";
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
import { CheckCircle2, CloudUpload, History, Send, X } from "lucide-react-native";
import { useKeyboardHeight } from "../../../hooks/useKeyboardHeight";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import {
  FEEDBACK_CATEGORY_OPTIONS,
  FeedbackCategory,
  FeedbackSubmitResult,
} from "../model/feedbackTypes";

interface FeedbackSheetModalProps {
  visible: boolean;
  screenshotUri: string | null;
  routeLabel: string;
  submitting: boolean;
  submitResult: FeedbackSubmitResult | null;
  onClose: () => void;
  onSubmit: (payload: {
    category: FeedbackCategory;
    message: string;
    includeScreenshot: boolean;
    includeActivityTrail: boolean;
  }) => void;
}

/**
 * Dutch in-app feedback modal with category chips, screenshot preview toggle,
 * keyboard-safe layout, and immediate offline/online confirmation state.
 */
export function FeedbackSheetModal({
  visible,
  screenshotUri,
  routeLabel,
  submitting,
  submitResult,
  onClose,
  onSubmit,
}: FeedbackSheetModalProps) {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();
  const { keyboardHeightSv } = useKeyboardHeight();
  const bottomSafePad = Math.max(insets.bottom, 16) + 12;

  const [category, setCategory] = useState<FeedbackCategory>("bug");
  const [message, setMessage] = useState("");
  const [includeScreenshot, setIncludeScreenshot] = useState(true);
  const [includeActivityTrail, setIncludeActivityTrail] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);

  useEffect(() => {
    if (visible) {
      setCategory("bug");
      setMessage("");
      setIncludeScreenshot(Boolean(screenshotUri));
      setIncludeActivityTrail(false);
      setInputFocused(false);
    }
  }, [visible, screenshotUri]);

  const animatedBottomStyle = useAnimatedStyle(() => ({
    paddingBottom: keyboardHeightSv.value,
  }));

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
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropDismiss} onPress={onClose} />
        <Animated.View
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
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>Feedback versturen</Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={[styles.closeButton, { backgroundColor: theme.surface }]}
              accessibilityRole="button"
              accessibilityLabel="Sluit feedbackvenster"
            >
              <X size={18} color={theme.textSecondary} />
            </Pressable>
          </View>

          {submitResult ? (
            <View style={[styles.confirmationBox, { paddingBottom: bottomSafePad }]}>
              <View
                style={[
                  styles.confirmIconCircle,
                  {
                    backgroundColor:
                      submitResult.delivery === "sent" ? theme.oliveSoft : theme.goldSoft,
                  },
                ]}
              >
                {submitResult.delivery === "sent" ? (
                  <CheckCircle2 size={32} color={theme.success} />
                ) : (
                  <CloudUpload size={32} color={theme.terracotta} />
                )}
              </View>
              <Text style={[styles.confirmTitle, { color: theme.textPrimary }]}>
                {submitResult.delivery === "sent"
                  ? "Bedankt voor je feedback"
                  : "Feedback opgeslagen"}
              </Text>
              <Text style={[styles.confirmBody, { color: theme.textSecondary }]}>
                {submitResult.delivery === "sent"
                  ? "Je melding is direct verstuurd. Bedankt voor het helpen verbeteren van Zayto."
                  : "Je melding staat veilig opgeslagen en wordt automatisch verstuurd zodra je internet hebt."}
              </Text>
              <Pressable
                onPress={onClose}
                style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
                accessibilityRole="button"
              >
                <Text style={styles.primaryBtnText}>Sluiten</Text>
              </Pressable>
            </View>
          ) : (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[styles.formContent, { paddingBottom: bottomSafePad }]}
            >
              <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
                Waar gaat het over?
              </Text>
              <View style={styles.chipRow}>
                {FEEDBACK_CATEGORY_OPTIONS.map((opt) => {
                  const selected = category === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => setCategory(opt.id)}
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
                        style={[
                          styles.chipText,
                          { color: selected ? "#FFFFFF" : theme.textPrimary },
                        ]}
                      >
                        {opt.labelNl}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
                Omschrijving
              </Text>
              <TextInput
                value={message}
                onChangeText={setMessage}
                onFocus={() => setInputFocused(true)}
                onBlur={() => setInputFocused(false)}
                placeholder="Vertel kort wat er niet klopt of beter kan"
                placeholderTextColor={theme.textMuted}
                multiline
                maxLength={1000}
                textAlignVertical="top"
                style={[
                  styles.textArea,
                  {
                    backgroundColor: theme.surfaceElevated,
                    color: theme.textPrimary,
                    borderColor: inputFocused ? theme.primary : theme.border,
                  },
                ]}
              />

              {screenshotUri ? (
                <View
                  style={[
                    styles.screenshotCard,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                  ]}
                >
                  <Image
                    source={{ uri: screenshotUri }}
                    style={[
                      styles.screenshotThumb,
                      !includeScreenshot && styles.screenshotThumbDimmed,
                    ]}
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
                    trackColor={{ false: theme.border, true: theme.primary }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              ) : null}

              <View
                style={[
                  styles.consentCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <View style={[styles.consentIconWrap, { backgroundColor: theme.primarySoft }]}>
                  <History size={18} color={theme.primary} />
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
                  trackColor={{ false: theme.border, true: theme.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <Text style={[styles.privacyHint, { color: theme.textMuted }]}>
                Alleen app-versie en toesteltype worden altijd meegestuurd.
              </Text>

              <Pressable
                onPress={handleSubmit}
                disabled={!canSubmit}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor: canSubmit ? theme.primary : theme.border,
                  },
                ]}
                accessibilityRole="button"
                accessibilityState={{ disabled: !canSubmit }}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <View style={styles.primaryBtnInner}>
                    <Send size={16} color={canSubmit ? "#FFFFFF" : theme.textSecondary} />
                    <Text
                      style={[
                        styles.primaryBtnText,
                        { color: canSubmit ? "#FFFFFF" : theme.textSecondary },
                      ]}
                    >
                      Verstuur feedback
                    </Text>
                  </View>
                )}
              </Pressable>
            </ScrollView>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    justifyContent: "flex-end",
  },
  backdropDismiss: {
    flex: 1,
  },
  sheetContainer: {
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingTop: 18,
    paddingHorizontal: 18,
    maxHeight: "88%",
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
  textArea: {
    minHeight: 96,
    maxHeight: 160,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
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
    color: "#FFFFFF",
  },
  confirmationBox: {
    alignItems: "center",
    paddingVertical: 16,
    paddingBottom: 28,
    gap: 12,
  },
  confirmIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 18,
    textAlign: "center",
  },
  confirmBody: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginBottom: 6,
  },
});
