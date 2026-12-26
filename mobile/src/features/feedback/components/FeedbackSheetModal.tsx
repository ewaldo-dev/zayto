import React, { useState } from "react";
import {
  Image,
  Keyboard,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { History, Send, X } from "lucide-react-native";
import { BottomSheet } from "../../../components/suryoye-ui/BottomSheet";
import { SuryoyeButton } from "../../../components/suryoye-ui/SuryoyeButton";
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
  onSubmit: (payload: FeedbackFormPayload) => void;
}

function FeedbackFormContent({
  screenshotUri,
  routeLabel,
  submitting,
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
    <View style={styles.formContent}>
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
          scrollEnabled={false}
          maxLength={1000}
          textAlignVertical="top"
          underlineColorAndroid="transparent"
          style={[
            styles.textArea,
            {
              backgroundColor: theme.surfaceElevated,
              color: theme.textPrimary,
              borderColor: inputFocused ? theme.oliveText : theme.inputBorder,
            },
          ]}
        />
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

      <SuryoyeButton
        label="Verstuur feedback"
        onPress={handleSubmit}
        disabled={!canSubmit && !submitting}
        loading={submitting}
        icon={<Send size={16} color={canSubmit ? theme.onPrimary : theme.disabledText} />}
        style={styles.submitBtn}
      />
    </View>
  );
}

/**
 * Dutch in-app feedback modal built on BottomSheet with category chips,
 * screenshot preview toggle, keyboard-safe scrolling, and immediate confirmation state.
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

  const handleRequestClose = () => {
    if (submitting) return;
    onClose();
  };

  return (
    <BottomSheet
      testID="feedback-sheet-modal"
      visible={visible}
      onClose={handleRequestClose}
      dismissDisabled={submitting}
      keyboardAware
      scrollable
      tone="canvas"
      animationType="slide"
      maxHeight="88%"
      maxWidth={600}
      backdropAccessibilityLabel="Sluit feedbackvenster"
      header={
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
      }
    >
      {submitResult ? (
        <FeedbackConfirmationView
          submitResult={submitResult}
          onClose={onClose}
          onRetry={onRetryError}
        />
      ) : (
        <FeedbackFormContent
          key={sessionKey}
          screenshotUri={screenshotUri}
          routeLabel={routeLabel}
          submitting={submitting}
          onSubmit={onSubmit}
        />
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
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
  textArea: {
    minHeight: 96,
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
  submitBtn: {
    width: "100%",
    marginTop: 4,
  },
});
