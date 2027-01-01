import React, { ComponentRef, ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Dimensions, Platform, StyleSheet, View } from "react-native";
import Constants from "expo-constants";
import { triggerImpactHaptic } from "../../../core/utils/hapticsUtils";
import { usePathname } from "expo-router";
import { captureRef } from "react-native-view-shot";
import { feedbackRepository } from "../../../core/db/repositories";
import { useAppStore } from "../../../store/useAppStore";
import { deleteFeedbackScreenshot } from "../engine/feedbackStorage";
import { feedbackSyncService } from "../engine/feedbackSyncService";
import { useScreenshotFeedbackTrigger } from "../hooks/useScreenshotFeedbackTrigger";
import { useShakeFeedbackTrigger } from "../hooks/useShakeFeedbackTrigger";
import {
  getActiveStudyContext,
  getBreadcrumbsSnapshot,
  recordActionBreadcrumb,
  recordNavigationBreadcrumb,
} from "../model/breadcrumbTracker";
import {
  FeedbackCategory,
  FeedbackRuntimeContext,
  FeedbackSubmitResult,
  formatFeedbackScreenName,
  isExamRoute,
  isOnboardingRoute,
} from "../model/feedbackTypes";
import { FeedbackPromptBanner } from "./FeedbackPromptBanner";
import { FeedbackSheetModal } from "./FeedbackSheetModal";

const BANNER_AUTO_HIDE_MS = 12000;

interface FeedbackHostProps {
  children: ReactNode;
}

/**
 * Root wrapper that captures screen snapshots, tracks Expo Router breadcrumbs,
 * listens for screenshot/shake triggers, and hosts the global feedback modal.
 */
export function FeedbackHost({ children }: FeedbackHostProps) {
  const pathname = usePathname() || "/";
  const legalAccepted = useAppStore((s) => s.legalAccepted);
  const shakeEnabled = useAppStore((s) => s.feedbackShakeEnabled);
  /** A level-up or the streak screen; iOS can refuse a second native modal over it. */
  const isCelebrationOpen = useAppStore(
    (s) => s.showLevelUpModal || s.activeStreakMoment !== null
  );

  const captureRootRef = useRef<ComponentRef<typeof View>>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const capturedUriRef = useRef<string | null>(null);

  const [bannerVisible, setBannerVisible] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalSessionKey, setModalSessionKey] = useState(0);
  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<FeedbackSubmitResult | null>(null);

  const triggersAllowed =
    legalAccepted &&
    !isExamRoute(pathname) &&
    !isOnboardingRoute(pathname) &&
    !modalVisible &&
    !isCelebrationOpen;

  useEffect(() => {
    recordNavigationBreadcrumb(pathname);
  }, [pathname]);

  const feedbackActive = modalVisible || bannerVisible;

  useEffect(() => {
    useAppStore.getState().setFeedbackModalOpen(feedbackActive);
  }, [feedbackActive]);

  useEffect(() => {
    return () => {
      useAppStore.getState().setFeedbackModalOpen(false);
    };
  }, []);

  const clearBannerTimer = useCallback(() => {
    if (bannerTimerRef.current) {
      clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
  }, []);

  const captureCurrentScreen = useCallback(async (): Promise<string | null> => {
    if (Platform.OS === "web" || !captureRootRef.current) {
      return null;
    }
    try {
      const uri = await captureRef(captureRootRef as unknown as Parameters<typeof captureRef>[0], {
        format: "jpg",
        quality: 0.72,
        result: "tmpfile",
      });
      return uri || null;
    } catch (err) {
      console.warn("Failed to capture in-app screenshot:", err);
      return null;
    }
  }, []);

  const replaceCapturedUri = useCallback((nextUri: string | null, deletePrevious: boolean) => {
    const prevUri = capturedUriRef.current;
    capturedUriRef.current = nextUri;
    setCapturedUri(nextUri);
    if (deletePrevious && prevUri && prevUri !== nextUri) {
      deleteFeedbackScreenshot(prevUri);
    }
  }, []);

  const dismissBannerAndCleanup = useCallback(() => {
    clearBannerTimer();
    setBannerVisible(false);
    replaceCapturedUri(null, true);
  }, [clearBannerTimer, replaceCapturedUri]);

  const openModalWithCapture = useCallback(
    async (triggerSource: "shake" | "manual") => {
      clearBannerTimer();
      setBannerVisible(false);
      setSubmitResult(null);
      recordActionBreadcrumb("feedback_open", triggerSource);
      const uri = await captureCurrentScreen();
      replaceCapturedUri(uri, true);
      setModalSessionKey((seq) => seq + 1);
      setModalVisible(true);
    },
    [captureCurrentScreen, clearBannerTimer, replaceCapturedUri]
  );

  // Trigger 1: OS screenshot detected -> show subtle 12s prompt banner
  const handleScreenshotDetected = useCallback(async () => {
    clearBannerTimer();
    recordActionBreadcrumb("feedback_screenshot_detected");
    const uri = await captureCurrentScreen();
    replaceCapturedUri(uri, true);
    setBannerVisible(true);
    bannerTimerRef.current = setTimeout(() => {
      dismissBannerAndCleanup();
    }, BANNER_AUTO_HIDE_MS);
  }, [captureCurrentScreen, clearBannerTimer, dismissBannerAndCleanup, replaceCapturedUri]);

  useScreenshotFeedbackTrigger(triggersAllowed, () => {
    void handleScreenshotDetected();
  });

  // Trigger 2: Deliberate device shake -> haptic tick + open feedback sheet
  useShakeFeedbackTrigger(triggersAllowed && shakeEnabled, () => {
    triggerImpactHaptic("light");
    openModalWithCapture("shake").catch(() => undefined);
  });

  const openModalWithCaptureRef = useRef(openModalWithCapture);
  useEffect(() => {
    openModalWithCaptureRef.current = openModalWithCapture;
  }, [openModalWithCapture]);

  // Trigger 3: Manual open request from StatsScreen or any other screen
  useEffect(() => {
    const unsubscribe = useAppStore.subscribe((state, prevState) => {
      if (
        state.feedbackModalRequestSeq !== prevState.feedbackModalRequestSeq &&
        state.legalAccepted
      ) {
        void openModalWithCaptureRef.current("manual");
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    return () => clearBannerTimer();
  }, [clearBannerTimer]);

  const handleBannerReportPress = () => {
    clearBannerTimer();
    setBannerVisible(false);
    setSubmitResult(null);
    recordActionBreadcrumb("feedback_open", "screenshot_banner");
    setModalSessionKey((seq) => seq + 1);
    setModalVisible(true);
  };

  const handleCloseModal = () => {
    if (submitting) return;
    setModalVisible(false);
    setSubmitResult(null);
    replaceCapturedUri(null, true);
  };

  const handleRetryError = () => {
    setSubmitResult(null);
  };

  const handleSubmit = async (payload: {
    category: FeedbackCategory;
    message: string;
    includeScreenshot: boolean;
    includeActivityTrail: boolean;
  }) => {
    setSubmitting(true);
    try {
      const { width, height } = Dimensions.get("window");
      let contentVersion = "unknown";
      try {
        contentVersion = feedbackRepository.getContentVersion();
      } catch {
        // Ignore if DB unavailable
      }

      const context: FeedbackRuntimeContext = {
        appVersion: Constants.expoConfig?.version ?? "1.0.0",
        contentVersion,
        platform: Platform.OS,
        platformVersion: String(Platform.Version ?? ""),
        screenWidth: Math.round(width),
        screenHeight: Math.round(height),
        studyContext: getActiveStudyContext(),
      };

      const tempUri = capturedUriRef.current;

      const result = await feedbackSyncService.submit({
        category: payload.category,
        message: payload.message,
        route: pathname,
        context,
        breadcrumbs: payload.includeActivityTrail ? getBreadcrumbsSnapshot() : [],
        tempScreenshotUri: tempUri,
        includeScreenshot: payload.includeScreenshot,
      });

      // submit() has persisted or cleaned up tempUri; clear ref without deleting again
      replaceCapturedUri(null, false);
      if (result.delivery !== "error") {
        useAppStore.getState().markFeedbackSubmittedThisSession();
      }
      setSubmitResult(result);
    } catch (err) {
      console.warn("Failed to submit feedback:", err);
      setSubmitResult({ id: "local_error", delivery: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      <View ref={captureRootRef} collapsable={false} style={styles.root}>
        {children}
      </View>
      <FeedbackPromptBanner
        visible={bannerVisible && !modalVisible}
        onPressReport={handleBannerReportPress}
        onDismiss={dismissBannerAndCleanup}
      />
      <FeedbackSheetModal
        visible={modalVisible}
        sessionKey={modalSessionKey}
        screenshotUri={capturedUri}
        routeLabel={formatFeedbackScreenName(pathname)}
        submitting={submitting}
        submitResult={submitResult}
        onClose={handleCloseModal}
        onRetryError={handleRetryError}
        onSubmit={(p) => void handleSubmit(p)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
