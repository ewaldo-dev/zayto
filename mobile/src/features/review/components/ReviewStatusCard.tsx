import { StyleSheet, Text, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { SurfaceCard } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { SPACING } from "../../../theme/tokens";

interface ReviewStatusCardProps {
  Icon: LucideIcon;
  tone?: "primary" | "olive";
  title: string;
  body: string;
  compact?: boolean;
  testID?: string;
  /** Actions and extra content below the body. */
  children: React.ReactNode;
}

/** Centered status card of the Oefenen lobby for the empty and caught-up states. */
export function ReviewStatusCard({
  Icon,
  tone = "primary",
  title,
  body,
  compact = false,
  testID,
  children,
}: ReviewStatusCardProps) {
  const theme = useSuryoyeTheme();
  const circleColor = tone === "olive" ? theme.oliveSoft : theme.primarySoft;
  const iconColor = tone === "olive" ? theme.oliveText : theme.primaryText;

  return (
    <SurfaceCard testID={testID} padding={compact ? "md" : "lg"} style={styles.card}>
      <View
        style={[
          styles.iconCircle,
          compact && styles.iconCircleCompact,
          { backgroundColor: circleColor },
        ]}
      >
        <Icon size={compact ? 26 : 30} color={iconColor} />
      </View>
      <Text style={[styles.title, compact && styles.titleCompact, { color: theme.textPrimary }]}>
        {title}
      </Text>
      <Text style={[styles.body, compact && styles.bodyCompact, { color: theme.textSecondary }]}>
        {body}
      </Text>
      {children}
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: "center",
    marginBottom: SPACING.cardGap,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  iconCircleCompact: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginBottom: 10,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 19,
    textAlign: "center",
    marginBottom: 8,
  },
  titleCompact: {
    fontSize: 17,
    marginBottom: 6,
  },
  body: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    marginBottom: 16,
  },
  bodyCompact: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
});
