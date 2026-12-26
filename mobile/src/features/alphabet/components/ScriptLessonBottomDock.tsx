import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { ArrowLeft, ArrowRight, CheckCircle2, XCircle } from "lucide-react-native";
import { SuryoyeButton } from "../../../components/suryoye-ui/SuryoyeButton";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";

export interface ScriptLessonBottomDockProps {
  kind: "intro" | "quiz";
  canGoBackIntro: boolean;
  introCtaLabel: string;
  introCtaIsJoiningStep: boolean;
  selectedId: string | null;
  correctOptionId?: string;
  explanationNl?: string;
  isLastStep: boolean;
  onStepBack: () => void;
  onAdvance: () => void;
}

/**
 * Fixed bottom action dock for script lessons (ADR-019 compliant).
 * Uses `SuryoyeButton` for both "Vorige" (`haptic="none"`) and primary actions,
 * wrapping cleanly on 320dp screens and large font scales without clipping.
 */
export const ScriptLessonBottomDock: React.FC<ScriptLessonBottomDockProps> = ({
  kind,
  canGoBackIntro,
  introCtaLabel,
  introCtaIsJoiningStep,
  selectedId,
  correctOptionId,
  explanationNl,
  isLastStep,
  onStepBack,
  onAdvance,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View style={[styles.bottomDock, { borderTopColor: theme.border }]}>
      <View style={styles.bottomDockInner}>
        {kind === "intro" ? (
          <View style={styles.introDockRow}>
            {canGoBackIntro && (
              <SuryoyeButton
                label="Vorige"
                variant="secondary"
                haptic="none"
                icon={<ArrowLeft size={16} color={theme.textPrimary} />}
                onPress={onStepBack}
                style={styles.backStepBtn}
                labelStyle={styles.backStepLabel}
              />
            )}
            <SuryoyeButton
              label={introCtaLabel}
              onPress={onAdvance}
              variant="primary"
              trailingIcon={
                !introCtaIsJoiningStep ? (
                  <ArrowRight size={17} color={theme.onPrimary} />
                ) : undefined
              }
              style={styles.dockPrimaryFlex}
            />
          </View>
        ) : selectedId !== null && explanationNl !== undefined ? (
          (() => {
            const isCorrectAnswer = selectedId === correctOptionId;
            return (
              <View style={styles.feedbackDock}>
                <View
                  style={[
                    styles.feedbackBanner,
                    {
                      backgroundColor: isCorrectAnswer ? theme.oliveSoft : theme.primarySoft,
                      borderColor: isCorrectAnswer ? theme.olive : theme.error,
                    },
                  ]}
                >
                  {isCorrectAnswer ? (
                    <CheckCircle2 size={18} color={theme.oliveText} />
                  ) : (
                    <XCircle size={18} color={theme.errorText} />
                  )}
                  <Text style={[styles.feedbackLine, { color: theme.textPrimary }]}>
                    {explanationNl.split(/([\u0700-\u074F\u200D]+)/g).map((part, idx) =>
                      /[\u0700-\u074F]/.test(part) ? (
                        <Text key={idx} style={styles.inlineSerto}>
                          {padSertoText(part)}
                        </Text>
                      ) : (
                        part
                      )
                    )}
                  </Text>
                </View>
                <SuryoyeButton
                  label={isLastStep ? "Bekijk resultaat" : "Volgende"}
                  onPress={onAdvance}
                  variant={isCorrectAnswer ? "growth" : "primary"}
                  trailingIcon={
                    <ArrowRight
                      size={17}
                      color={isCorrectAnswer ? theme.onOlive : theme.onPrimary}
                    />
                  }
                  style={styles.dockPrimaryBtn}
                />
              </View>
            );
          })()
        ) : (
          <View style={styles.dockHintWrap}>
            <Text style={[styles.dockHintText, { color: theme.textMuted }]}>
              Kies het juiste antwoord
            </Text>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  bottomDock: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bottomDockInner: {
    ...centeredContentStyle,
  },
  introDockRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  backStepBtn: {
    paddingHorizontal: 14,
    flexShrink: 0,
  },
  backStepLabel: {
    fontSize: 14,
  },
  dockPrimaryFlex: {
    flex: 1,
    minWidth: 160,
  },
  dockPrimaryBtn: {
    width: "100%",
  },
  feedbackDock: {
    gap: 10,
  },
  feedbackBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  feedbackLine: {
    flex: 1,
    minWidth: 0,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
  },
  inlineSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 19,
    includeFontPadding: true,
  },
  dockHintWrap: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  dockHintText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
  },
});
