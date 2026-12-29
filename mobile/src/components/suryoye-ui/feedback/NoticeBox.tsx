import React from "react";
import { StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { SuryoyeTheme, useSuryoyeTheme } from "@/theme/colors";
import { SURAYT_FONTS } from "@/theme/typography";

export type NoticeBoxTone = "neutral" | "info" | "success" | "warning" | "error";

export interface NoticeBoxColors {
  background: string;
  border: string;
  title: string;
  body: string;
}

export interface NoticeBoxProps {
  tone?: NoticeBoxTone;
  icon?: React.ReactNode;
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  live?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Resolves WCAG 2.1 AA theme tokens for every NoticeBox tone across light and dark modes.
 * Kept distinct per semantic role: `info` uses opaque neutral surface with strong border
 * and quiet primary accent text (never bordeaux borders or error tints), while `warning`
 * uses `warningText` on `goldSoft` (>= 5.3:1 on both background and surfaceElevated).
 * Borders of success, warning, and error reach >= 3:1; neutral and info stay decorative.
 */
export function resolveNoticeBoxColors(tone: NoticeBoxTone, theme: SuryoyeTheme): NoticeBoxColors {
  switch (tone) {
    case "info":
      return {
        background: theme.surface,
        border: theme.borderStrong,
        title: theme.primaryText,
        body: theme.textPrimary,
      };
    case "success":
      return {
        background: theme.oliveSoft,
        border: theme.oliveIndicator,
        title: theme.oliveText,
        body: theme.textPrimary,
      };
    case "warning":
      return {
        background: theme.goldSoft,
        border: theme.goldBorder,
        title: theme.warningText,
        body: theme.textPrimary,
      };
    case "error":
      return {
        background: theme.primarySoft,
        border: theme.primaryIndicator,
        title: theme.errorText,
        body: theme.textPrimary,
      };
    case "neutral":
    default:
      return {
        background: theme.surface,
        border: theme.border,
        title: theme.textPrimary,
        body: theme.textSecondary,
      };
  }
}

function isTextNode(node: React.ReactNode): node is string | number {
  return typeof node === "string" || typeof node === "number";
}

function flattenChildren(children: React.ReactNode): React.ReactNode[] {
  return React.Children.toArray(children).flatMap((child) =>
    React.isValidElement<React.PropsWithChildren>(child) && child.type === React.Fragment
      ? flattenChildren(child.props.children).map((nested, index) =>
          React.isValidElement(nested)
            ? React.cloneElement(nested, { key: `${child.key}-${nested.key ?? index}` })
            : nested
        )
      : [child]
  );
}

/**
 * Joins consecutive strings and numbers into one `<Text>` so a bare string never
 * lands directly under a native `<View>` (a render crash on Android and iOS).
 */
function renderNoticeContent(children: React.ReactNode, color: string): React.ReactNode[] {
  const content: React.ReactNode[] = [];
  let textRun = "";

  const flushText = () => {
    if (textRun.trim().length > 0) {
      content.push(
        <Text key={`text-${content.length}`} style={[styles.body, { color }]}>
          {textRun}
        </Text>
      );
    }
    textRun = "";
  };

  for (const child of flattenChildren(children)) {
    if (isTextNode(child)) {
      textRun += String(child);
    } else {
      flushText();
      content.push(child);
    }
  }
  flushText();
  return content;
}

/**
 * Shared inline callout and feedback banner (ADR-020).
 * Loose text next to elements stacks vertically; pass one `<Text>` with nested `<Text>`
 * nodes for inline formatting. `icon` is decorative and hidden from screen readers, so
 * any meaning it carries must also be present in the text.
 * Keeps containers with `action` non-accessible so child controls remain focusable,
 * sets `accessible` on action-less live notices so screen readers announce them as a unit,
 * and avoids `overflow: "hidden"` so Serto Zow'e vowel marks are never clipped (ADR-004).
 */
export const NoticeBox: React.FC<NoticeBoxProps> = ({
  tone = "neutral",
  icon,
  title,
  children,
  action,
  live = false,
  style,
  testID,
}) => {
  const theme = useSuryoyeTheme();
  const colors = resolveNoticeBoxColors(tone, theme);
  const isAlert = live && (tone === "warning" || tone === "error");
  const hasAction = Boolean(action);

  return (
    <View
      testID={testID}
      accessible={live && !hasAction ? true : undefined}
      accessibilityRole={isAlert ? "alert" : undefined}
      accessibilityLiveRegion={live ? "polite" : undefined}
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      <View style={styles.row}>
        {icon ? (
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={styles.iconSlot}
          >
            {icon}
          </View>
        ) : null}
        <View style={styles.content}>
          {title ? <Text style={[styles.title, { color: colors.title }]}>{title}</Text> : null}
          {renderNoticeContent(children, colors.body)}
        </View>
      </View>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  iconSlot: {
    marginTop: 1,
    flexShrink: 0,
  },
  content: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 1,
  },
  body: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
    flexShrink: 1,
  },
  action: {
    alignSelf: "stretch",
    alignItems: "flex-start",
  },
});
