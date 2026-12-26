import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  I18nManager,
  Image,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { initializeDatabase } from "../db/client";
import { applyDevExperienceOnStartup } from "../dev/applyDevExperience";
import { feedbackRepository, studyContentRepository } from "../core/db/repositories";
import { purgeOrphanedTempRecordings } from "../core/utils/tempRecordingCleanup";
import { syncUserStatsFromDb } from "../engine/tracker";
import { useAppStore } from "../store/useAppStore";
import { useSuryoyeTheme } from "../theme/colors";
import { AudioErrorBanner } from "../components/suryoye-ui/AudioErrorBanner";
import { AppErrorView } from "../components/suryoye-ui/AppErrorView";
import { LevelUpModal } from "../components/suryoye-ui/LevelUpModal";
import { RootErrorCatcher } from "../components/suryoye-ui/RootErrorBoundary";
import { XpGainToast } from "../components/suryoye-ui/XpGainToast";
import { FeedbackHost } from "../features/feedback/components/FeedbackHost";
import { feedbackSyncService } from "../features/feedback/engine/feedbackSyncService";
import { syncSentryActivation } from "../features/feedback/engine/sentrySetup";

export { RootErrorBoundary as ErrorBoundary } from "../components/suryoye-ui/RootErrorBoundary";

// Keep app shell strictly LTR so explicit `row-reverse` Serto builders never double-flip on RTL locales.
I18nManager.allowRTL(false);
if (I18nManager.isRTL) {
  I18nManager.forceRTL(false);
}

function RootLayout() {
  const theme = useSuryoyeTheme();
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState(false);
  const [dbRetryToken, setDbRetryToken] = useState(0);

  const [fontsLoaded] = useFonts({
    "NotoSansSyriacWestern-Regular": require("../../assets/fonts/NotoSansSyriacWestern-Regular.ttf"),
    "NotoSans-Regular": require("../../assets/fonts/NotoSans-Regular.ttf"),
    "NotoSans-Bold": require("../../assets/fonts/NotoSans-Bold.ttf"),
  });

  useEffect(() => {
    let mounted = true;
    try {
      purgeOrphanedTempRecordings();
    } catch {
      // Non-blocking crash-recovery sweep for orphaned temp voice recordings.
    }
    initializeDatabase()
      .then(() => {
        if (__DEV__) {
          try {
            applyDevExperienceOnStartup();
          } catch (seedErr) {
            console.warn("Failed to apply developer startup experience:", seedErr);
          }
        }
        try {
          syncUserStatsFromDb();
          const prefs = studyContentRepository.getOnboardingPreferences();
          const store = useAppStore.getState();
          store.setScriptAutoPlayAudio(prefs.scriptAutoPlayAudio);
          store.setScriptSpeakingMode(prefs.scriptSpeakingMode);
          const legalAccepted = Boolean(prefs.legalAcceptedAt);
          const crashReportingEnabled = feedbackRepository.getCrashReportingEnabled();
          store.setLegalAccepted(legalAccepted);
          store.setFeedbackShakeEnabled(feedbackRepository.getShakeEnabled());
          store.setCrashReportingEnabled(crashReportingEnabled);
          syncSentryActivation(legalAccepted, crashReportingEnabled);
          feedbackSyncService.setQueueStatusListener(({ pendingCount, failedCount }) => {
            useAppStore.getState().setPendingFeedbackCount(pendingCount);
            useAppStore.getState().setFailedFeedbackCount(failedCount);
          });
          feedbackSyncService.initializeStartup();
          feedbackSyncService.startNetworkSync();
          if (legalAccepted) {
            void feedbackSyncService.flushPending();
          }
        } catch (syncErr) {
          console.warn("Failed to sync user stats from SQLite:", syncErr);
        }
        if (mounted) setDbReady(true);
      })
      .catch((err) => {
        console.error("Failed to initialize surayt.db:", err);
        if (mounted) setDbError(true);
      });
    return () => {
      mounted = false;
      feedbackSyncService.stopNetworkSync();
    };
  }, [dbRetryToken]);

  // Automatic midnight & foreground sync of todayXp, totalXp, and streak
  useEffect(() => {
    if (!dbReady) return;
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        try {
          syncUserStatsFromDb();
          if (useAppStore.getState().legalAccepted) {
            void feedbackSyncService.flushPending();
          }
        } catch {}
      }
    });
    return () => sub.remove();
  }, [dbReady]);

  if (dbError) {
    return (
      <AppErrorView
        title="De database kon niet worden geladen"
        description="Zayto kon het lesmateriaal op dit toestel niet openen. Probeer het opnieuw. Blijft dit gebeuren, neem dan contact op via onze supportpagina."
        onRetry={() => {
          setDbError(false);
          setDbRetryToken((n) => n + 1);
        }}
        showSupportLink
        fontsLoaded={fontsLoaded}
      />
    );
  }

  if (!fontsLoaded || !dbReady) {
    return (
      <View style={[styles.centerScreen, { backgroundColor: theme.background }]}>
        <Image
          source={require("../../assets/images/splash-icon.png")}
          style={styles.splashLogo}
          resizeMode="contain"
        />
        <ActivityIndicator size="small" color={theme.primaryText} style={styles.spinner} />
        <Text style={[styles.loadingTitle, { color: theme.textPrimary }]}>
          Zayto wordt geladen...
        </Text>
      </View>
    );
  }

  return (
    <RootErrorCatcher>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.background }}>
        <KeyboardProvider>
          <StatusBar style={theme.isDark ? "light" : "dark"} />
          <FeedbackHost>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: theme.background },
                animation: "fade_from_bottom",
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="onboarding"
                options={{ headerShown: false, gestureEnabled: false }}
              />
              <Stack.Screen
                name="exam/[key]"
                options={{ headerShown: false, gestureEnabled: false }}
              />
              <Stack.Screen
                name="alphabet/exam"
                options={{ headerShown: false, gestureEnabled: false }}
              />
              <Stack.Screen
                name="settings/index"
                options={{ headerShown: false, animation: "slide_from_right" }}
              />
              <Stack.Screen
                name="settings/about"
                options={{ headerShown: false, animation: "slide_from_right" }}
              />
              <Stack.Screen
                name="settings/licenses"
                options={{ headerShown: false, animation: "slide_from_right" }}
              />
            </Stack>
            <AudioErrorBanner />
            <XpGainToast />
            <LevelUpModal />
          </FeedbackHost>
        </KeyboardProvider>
      </GestureHandlerRootView>
    </RootErrorCatcher>
  );
}

export default RootLayout;

const styles = StyleSheet.create({
  centerScreen: { flex: 1, alignItems: "center", justifyContent: "center" },
  splashLogo: { width: 144, height: 144, marginBottom: 16 },
  spinner: { marginTop: 4 },
  loadingTitle: { marginTop: 14, fontSize: 15, fontWeight: "600" },
});
