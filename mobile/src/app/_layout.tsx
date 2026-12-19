import { useEffect, useState } from "react";
import { ActivityIndicator, AppState, Image, StyleSheet, Text, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { initializeDatabase } from "../db/client";
import { applyDevExperienceOnStartup } from "../dev/applyDevExperience";
import { feedbackRepository, studyContentRepository } from "../core/db/repositories";
import { syncUserStatsFromDb } from "../engine/tracker";
import { useAppStore } from "../store/useAppStore";
import { useSuryoyeTheme } from "../theme/colors";
import { AudioErrorBanner } from "../components/suryoye-ui/AudioErrorBanner";
import { LevelUpModal } from "../components/suryoye-ui/LevelUpModal";
import { FeedbackHost } from "../features/feedback/components/FeedbackHost";
import { feedbackSyncService } from "../features/feedback/engine/feedbackSyncService";
import { syncSentryActivation } from "../features/feedback/engine/sentrySetup";

function RootLayout() {
  const theme = useSuryoyeTheme();
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  const [fontsLoaded] = useFonts({
    "NotoSansSyriacWestern-Regular": require("../../assets/fonts/NotoSansSyriacWestern-Regular.ttf"),
    "NotoSansSyriacWestern-Bold": require("../../assets/fonts/NotoSansSyriacWestern-Bold.ttf"),
    "NotoSans-Regular": require("../../assets/fonts/NotoSans-Regular.ttf"),
    "NotoSans-Bold": require("../../assets/fonts/NotoSans-Bold.ttf"),
  });

  useEffect(() => {
    let mounted = true;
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
        if (mounted) setDbError(String(err));
      });
    return () => {
      mounted = false;
      feedbackSyncService.stopNetworkSync();
    };
  }, []);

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
      <View style={[styles.centerScreen, { backgroundColor: theme.background }]}>
        <Text style={{ color: theme.error, fontSize: 16, textAlign: "center", padding: 24 }}>
          Database fout: {dbError}
        </Text>
      </View>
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
        <ActivityIndicator size="small" color={theme.primary} style={styles.spinner} />
        <Text style={[styles.loadingTitle, { color: theme.textPrimary }]}>
          Zayto wordt geladen...
        </Text>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.background }}>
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
          <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="exam/[key]" options={{ headerShown: false, gestureEnabled: false }} />
        </Stack>
        <AudioErrorBanner />
        <LevelUpModal />
      </FeedbackHost>
    </GestureHandlerRootView>
  );
}

export default RootLayout;

const styles = StyleSheet.create({
  centerScreen: { flex: 1, alignItems: "center", justifyContent: "center" },
  splashLogo: { width: 144, height: 144, marginBottom: 16 },
  spinner: { marginTop: 4 },
  loadingTitle: { marginTop: 14, fontSize: 15, fontWeight: "600" },
});
