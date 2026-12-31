import React from "react";
import { LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import { Check, Lock } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

export type PathConnectorState = "hidden" | "default" | "completed";

export type PathNodeVariant =
  "done" | "active" | "idle" | "locked" | "ready" | "remediation" | "examReady" | "storyAvailable";

export type PathActiveTone = "primary" | "saffron" | "terracotta";

export interface PathRailNodeProps {
  variant: PathNodeVariant;
  topConnector: PathConnectorState;
  bottomConnector: PathConnectorState;
  /** Tone applied to the ring and dot when `variant === "active"`. */
  tone?: PathActiveTone;
  /** Short label centered inside the node circle (for example chapter order or "S1"). */
  label?: string;
  /** Optional icon overriding the default glyph for the variant. */
  icon?: React.ReactNode;
  /** Uses the slightly tighter 10px label size (e.g., "S1" in Part 1). */
  compactLabel?: boolean;
}

export interface PathStopRowProps {
  rail: PathRailNodeProps;
  compact?: boolean;
  onLayout?: (event: LayoutChangeEvent) => void;
  children: React.ReactNode;
}

function resolveConnectorColor(
  state: PathConnectorState,
  completedColor: string,
  upcomingColor: string
): string {
  switch (state) {
    case "hidden":
      return "transparent";
    case "completed":
      return completedColor;
    case "default":
    default:
      return upcomingColor;
  }
}

/**
 * Vertical timeline rail column with top/bottom connectors and a status node circle.
 * Preserves the tuned 34px rail width and 12px right margin used across all path stops.
 * Completed nodes are unified at compact 20px across Part 1 and Part 2+.
 */
export const PathRailNode: React.FC<PathRailNodeProps> = ({
  variant,
  topConnector,
  bottomConnector,
  tone = "primary",
  label,
  icon,
  compactLabel = false,
}) => {
  const theme = useSuryoyeTheme();
  const topColor = resolveConnectorColor(topConnector, theme.railCompleted, theme.border);
  const bottomColor = resolveConnectorColor(bottomConnector, theme.railCompleted, theme.border);
  const labelStyle = compactLabel ? styles.nodeNumCompact : styles.nodeNum;

  const renderNode = () => {
    if (variant === "done") {
      return (
        <View style={[styles.nodeCompactDone, { backgroundColor: theme.olive }]}>
          {icon ?? <Check size={11} color={theme.onOlive} strokeWidth={3} />}
        </View>
      );
    }

    if (variant === "active") {
      const ringColor =
        tone === "terracotta"
          ? theme.terracottaSoft
          : tone === "saffron"
            ? theme.goldSoft
            : theme.primarySoft;
      const dotColor =
        tone === "terracotta"
          ? theme.terracotta
          : tone === "saffron"
            ? theme.saffron
            : theme.primary;
      const inkColor =
        tone === "terracotta"
          ? theme.onTerracotta
          : tone === "saffron"
            ? theme.onSaffron
            : theme.onPrimary;

      return (
        <View style={[styles.nodeActiveRing, { backgroundColor: ringColor }]}>
          <View style={[styles.nodeActiveDot, { backgroundColor: dotColor }]}>
            {icon ??
              (label !== undefined ? (
                <Text style={[labelStyle, { color: inkColor }]}>{label}</Text>
              ) : null)}
          </View>
        </View>
      );
    }

    if (variant === "locked") {
      return (
        <View
          style={[
            styles.nodeRegular,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          {icon ?? <Lock size={11} color={theme.textMuted} />}
        </View>
      );
    }

    if (variant === "examReady") {
      return (
        <View
          style={[
            styles.nodeRegular,
            { backgroundColor: theme.saffron, borderColor: theme.saffronIndicator },
          ]}
        >
          {icon}
        </View>
      );
    }

    if (variant === "storyAvailable") {
      return (
        <View
          style={[
            styles.nodeRegular,
            { backgroundColor: theme.primarySoft, borderColor: theme.primary },
          ]}
        >
          {icon}
        </View>
      );
    }

    const borderColor =
      variant === "remediation"
        ? theme.terracotta
        : variant === "ready"
          ? theme.primary
          : theme.border;
    const textColor =
      variant === "remediation"
        ? theme.terracottaText
        : variant === "ready"
          ? theme.primaryText
          : theme.textMuted;

    return (
      <View style={[styles.nodeRegular, { backgroundColor: theme.background, borderColor }]}>
        {icon ??
          (label !== undefined ? (
            <Text style={[labelStyle, { color: textColor }]}>{label}</Text>
          ) : null)}
      </View>
    );
  };

  return (
    <View style={styles.railCol}>
      <View style={[styles.railHalf, styles.railHalfTop, { backgroundColor: topColor }]} />
      {renderNode()}
      <View style={[styles.railHalf, styles.railHalfBottom, { backgroundColor: bottomColor }]} />
    </View>
  );
};

/**
 * Shared layout shell for one stop on the Learning Path rail.
 * Keeps `stopRow` as the direct root view so `onLayout` reports exact coordinates
 * for active-row auto-scrolling in `useLearnPathController`.
 */
export const PathStopRow: React.FC<PathStopRowProps> = ({ rail, compact, onLayout, children }) => (
  <View style={styles.stopRow} onLayout={onLayout}>
    <PathRailNode {...rail} />
    <View style={[styles.contentCol, compact && styles.contentColCompact]}>{children}</View>
  </View>
);

interface PathRailTextRowProps {
  connector: PathConnectorState;
  children: React.ReactNode;
}

/** Row between two stops that carries the rail line on without a node of its own. */
export const PathRailTextRow: React.FC<PathRailTextRowProps> = ({ connector, children }) => {
  const theme = useSuryoyeTheme();
  const lineColor = resolveConnectorColor(connector, theme.railCompleted, theme.border);

  return (
    <View style={styles.stopRow}>
      <View style={styles.railCol}>
        <View
          testID="path-rail-line"
          style={[
            styles.railHalf,
            styles.railHalfTop,
            styles.railHalfBottom,
            { backgroundColor: lineColor },
          ]}
        />
      </View>
      <View style={styles.contentCol}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  stopRow: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  railCol: {
    width: 34,
    alignItems: "center",
    marginRight: 12,
  },
  railHalf: {
    width: 2,
    flex: 1,
  },
  railHalfTop: {
    marginTop: -StyleSheet.hairlineWidth,
  },
  railHalfBottom: {
    marginBottom: -StyleSheet.hairlineWidth,
  },
  nodeCompactDone: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  nodeRegular: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  nodeActiveRing: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  nodeActiveDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  nodeNum: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
  nodeNumCompact: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
  },
  contentCol: {
    flex: 1,
    justifyContent: "center",
    paddingVertical: 5,
  },
  contentColCompact: {
    paddingVertical: 2,
  },
});
