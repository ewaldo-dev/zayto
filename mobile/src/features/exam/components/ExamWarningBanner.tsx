import React from "react";
import { StyleProp, StyleSheet, Text, ViewStyle } from "react-native";
import { AlertTriangle } from "lucide-react-native";
import { NoticeBox, resolveNoticeBoxColors } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

export type ExamWarningBannerTone = "error" | "terracotta";

export interface ExamWarningBannerProps {
  message: string;
  tone?: ExamWarningBannerTone;
  style?: StyleProp<ViewStyle>;
}

/**
 * Compact, WCAG AA warning banner used for proctoring warnings during active exams
 * and abort reasons on exam reports. Delegates layout and live-region alert semantics
 * to `NoticeBox` while disabling text selection for exam integrity.
 */
export const ExamWarningBanner: React.FC<ExamWarningBannerProps> = ({
  message,
  tone = "error",
  style,
}) => {
  const theme = useSuryoyeTheme();
  const noticeTone = tone === "terracotta" ? "warning" : "error";
  const colors = resolveNoticeBoxColors(noticeTone, theme);

  return (
    <NoticeBox
      tone={noticeTone}
      live
      icon={<AlertTriangle size={15} color={colors.title} />}
      style={[styles.banner, style]}
    >
      <Text selectable={false} style={[styles.text, { color: colors.title }]}>
        {message}
      </Text>
    </NoticeBox>
  );
};

const styles = StyleSheet.create({
  banner: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  text: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 16,
    flexShrink: 1,
  },
});
