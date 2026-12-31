import { StyleSheet, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { ResultHero, SurfaceCard } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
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
  const iconColor = tone === "olive" ? theme.oliveText : theme.primaryText;

  return (
    <SurfaceCard testID={testID} padding={compact ? "md" : "lg"} style={styles.card}>
      <ResultHero
        size="sm"
        tone={tone}
        icon={<Icon size={compact ? 26 : 30} color={iconColor} />}
        title={title}
        subtitle={body}
      />
      <View style={[styles.actions, compact && styles.actionsCompact]}>{children}</View>
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: SPACING.cardGap,
  },
  actions: {
    width: "100%",
    alignItems: "center",
    marginTop: 16,
  },
  actionsCompact: {
    marginTop: 12,
  },
});
