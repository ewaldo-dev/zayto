import React from "react";
import { type Href, useRouter } from "expo-router";
import { ScreenTopBar } from "../../../components/suryoye-ui/ScreenTopBar";
import { navigateBackOrReplace } from "../../../engine/backNavigation";

interface SettingsTopBarProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  fallbackHref?: Href;
}

/**
 * Shared sub-screen header wrapping ScreenTopBar with fallback deep-link
 * navigation ("/(tabs)" by default when router.canGoBack() is false).
 * Selection haptic is owned by ScreenTopBar.
 */
export function SettingsTopBar({
  title,
  subtitle,
  onBack,
  fallbackHref = "/(tabs)",
}: SettingsTopBarProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    navigateBackOrReplace(router, fallbackHref);
  };

  return <ScreenTopBar centered title={title} subtitle={subtitle} onBack={handleBack} />;
}
