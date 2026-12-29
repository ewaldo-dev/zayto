import React from "react";
import { StyleProp, StyleSheet, Text, ViewStyle } from "react-native";
import { AlertTriangle } from "lucide-react-native";
import { NoticeBox, resolveNoticeBoxColors } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

export type ExamWarningBannerTone = "error" | "warning";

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
  const colors = resolveNoticeBoxColors(tone, theme);

  return (
    <NoticeBox
      tone={tone}
      live
      icon={<AlertTriangle size={15} color={colors.title} />}
      style={style}
    >
      <Text selectable={false} style={[styles.text, { color: colors.title }]}>
        {message}
      </Text>
    </NoticeBox>
  );
};

const styles = StyleSheet.create({
  text: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
    flexShrink: 1,
  },
});
