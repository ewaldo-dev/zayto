import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

export interface LicensePackageItem {
  name: string;
  copyright: string;
}

interface LicenseAccordionCardProps {
  title: string;
  licenseLabel: string;
  summary?: string;
  copyrightLines?: readonly string[];
  packages?: readonly LicensePackageItem[];
  licenseParagraphs: readonly string[];
  toggleLabel?: string;
}

/**
 * Expandable license notice card. Full license text is mounted only while
 * expanded and rendered with compact flowing body typography.
 */
export function LicenseAccordionCard({
  title,
  licenseLabel,
  summary,
  copyrightLines,
  packages,
  licenseParagraphs,
  toggleLabel = "Volledige licentietekst",
}: LicenseAccordionCardProps) {
  const theme = useSuryoyeTheme();
  const [expanded, setExpanded] = useState(false);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.border,
        },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
          <View
            style={[
              styles.badge,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <Text style={[styles.badgeText, { color: theme.textSecondary }]}>{licenseLabel}</Text>
          </View>
        </View>

        {summary ? (
          <Text style={[styles.summary, { color: theme.textSecondary }]}>{summary}</Text>
        ) : null}

        {copyrightLines && copyrightLines.length > 0 ? (
          <View style={styles.noticeList}>
            {copyrightLines.map((line) => (
              <Text key={line} style={[styles.copyrightText, { color: theme.textMuted }]}>
                {line}
              </Text>
            ))}
          </View>
        ) : null}

        {packages && packages.length > 0 ? (
          <View style={[styles.packageList, { borderTopColor: theme.border }]}>
            {packages.map((pkg) => (
              <View key={pkg.name} style={styles.packageRow}>
                <Text style={[styles.packageName, { color: theme.textPrimary }]}>{pkg.name}</Text>
                <Text style={[styles.packageCopyright, { color: theme.textMuted }]}>
                  {pkg.copyright}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      <Pressable
        onPress={() => setExpanded((prev) => !prev)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${toggleLabel} voor ${title}`}
        style={({ pressed }) => [
          styles.toggleBar,
          { borderTopColor: theme.border },
          pressed ? { backgroundColor: theme.surface } : undefined,
        ]}
      >
        <Text style={[styles.toggleText, { color: theme.primaryText }]}>
          {expanded ? "Verberg licentietekst" : toggleLabel}
        </Text>
        {expanded ? (
          <ChevronUp size={17} color={theme.primaryText} />
        ) : (
          <ChevronDown size={17} color={theme.primaryText} />
        )}
      </Pressable>

      {expanded ? (
        <View
          style={[
            styles.licenseBody,
            {
              backgroundColor: theme.surface,
              borderTopColor: theme.border,
            },
          ]}
        >
          {licenseParagraphs.map((paragraph, index) => (
            <Text key={index} style={[styles.licenseParagraph, { color: theme.textSecondary }]}>
              {paragraph}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  header: {
    padding: 16,
    gap: 8,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    flexShrink: 1,
  },
  badge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  badgeText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
  summary: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  noticeList: {
    gap: 4,
  },
  copyrightText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  packageList: {
    borderTopWidth: 1,
    paddingTop: 10,
    gap: 8,
  },
  packageRow: {
    gap: 1,
  },
  packageName: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
  },
  packageCopyright: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  toggleBar: {
    minHeight: 46,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  toggleText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  licenseBody: {
    borderTopWidth: 1,
    padding: 14,
    gap: 10,
  },
  licenseParagraph: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 18,
  },
});
