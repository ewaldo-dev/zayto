import React from "react";
import { Href, useRouter } from "expo-router";
import { ScreenTopBar } from "../../../components/suryoye-ui/ScreenTopBar";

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
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace(fallbackHref);
  };

  return <ScreenTopBar centered title={title} subtitle={subtitle} onBack={handleBack} />;
}
