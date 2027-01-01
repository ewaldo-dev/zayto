import { ActivityIndicator, I18nManager, Image, StyleSheet, Text, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { useRootAppBootstrap } from "../hooks/useRootAppBootstrap";
import { useSuryoyeTheme } from "../theme/colors";
import { AudioErrorBanner } from "../components/shell/AudioErrorBanner";
import { LevelUpModal } from "../components/shell/LevelUpModal";
import { XpGainToast } from "../components/shell/XpGainToast";
import { AppErrorView } from "../components/errors/AppErrorView";
import { RootErrorCatcher } from "../components/errors/RootErrorBoundary";
import { FeedbackHost } from "../features/feedback/components/FeedbackHost";
import { ReminderTapHandler } from "../features/reminders/components/ReminderTapHandler";
import { StreakMomentModal } from "../features/streak-moment/components/StreakMomentModal";

export { RootErrorBoundary as ErrorBoundary } from "../components/errors/RootErrorBoundary";

// Keep app shell strictly LTR so explicit `row-reverse` Serto builders never double-flip on RTL locales.
I18nManager.allowRTL(false);
if (I18nManager.isRTL) {
  I18nManager.forceRTL(false);
}

/** Swipe-back is off where leaving has its own rules. */
const LOCKED_SCREEN = { headerShown: false, gestureEnabled: false };

function RootLayout() {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();
  const { dbReady, storeHydrated, dbError, retryInit } = useRootAppBootstrap();

  const [fontsLoaded] = useFonts({
    "NotoSansSyriacWestern-Regular": require("../../assets/fonts/NotoSansSyriacWestern-Regular.ttf"),
    "NotoSans-Regular": require("../../assets/fonts/NotoSans-Regular.ttf"),
    "NotoSans-Bold": require("../../assets/fonts/NotoSans-Bold.ttf"),
  });

  if (dbError) {
    return (
      <AppErrorView
        title="De database kon niet worden geladen"
        description="Zayto kon het lesmateriaal op dit toestel niet openen. Probeer het opnieuw. Blijft dit gebeuren, neem dan contact op via onze supportpagina."
        onRetry={retryInit}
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
                contentStyle: {
                  backgroundColor: theme.background,
                  paddingLeft: insets.left,
                  paddingRight: insets.right,
                },
                animation: "fade_from_bottom",
              }}
            >
              <Stack.Screen
                name="(tabs)"
                options={{
                  headerShown: false,
                  // The tab layout and AdaptiveTabBar apply their own side insets.
                  contentStyle: { backgroundColor: theme.background },
                }}
              />
              <Stack.Screen name="onboarding" options={LOCKED_SCREEN} />
              <Stack.Screen name="welcome-back" options={LOCKED_SCREEN} />
              <Stack.Screen name="exam-level-offer" options={LOCKED_SCREEN} />
              <Stack.Screen name="reminder-offer" options={LOCKED_SCREEN} />
              <Stack.Screen name="save-progress" options={LOCKED_SCREEN} />
              <Stack.Screen name="exam/[key]" options={LOCKED_SCREEN} />
              <Stack.Screen name="alphabet/exam" options={LOCKED_SCREEN} />
              <Stack.Screen
                name="settings/index"
                options={{ headerShown: false, animation: "slide_from_right" }}
              />
              <Stack.Screen
                name="settings/backup"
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
            <StreakMomentModal />
            <ReminderTapHandler isReady={storeHydrated} />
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
