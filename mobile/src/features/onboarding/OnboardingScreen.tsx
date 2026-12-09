import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  GraduationCap,
  MoveLeft,
  Volume2,
  VolumeX,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { LearnerProfile, studyContentRepository } from "../../core/db/repositories";
import { useAppStore } from "../../store/useAppStore";
import { useSuryoyeTheme } from "../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";

const TOTAL_STEPS = 2;

interface ProfileOption {
  id: LearnerProfile;
  titleNl: string;
  subtitleNl: string;
}

const PROFILE_OPTIONS: ProfileOption[] = [
  {
    id: "beginner",
    titleNl: "Ik ben helemaal nieuw",
    subtitleNl: "Begin direct met je eerste letters, stap voor stap.",
  },
  {
    id: "heritage",
    titleNl: "Ik spreek of versta al Surayt",
    subtitleNl: "Koppel bekende klanken aan het Serto-schrift.",
  },
  {
    id: "reader",
    titleNl: "Ik kan Serto al lezen",
    subtitleNl: "Doe een korte leestest en sla het schrift over.",
  },
];

export default function OnboardingScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const setScriptAutoPlayAudio = useAppStore((s) => s.setScriptAutoPlayAudio);
  const setScriptSpeakingEnabled = useAppStore((s) => s.setScriptSpeakingEnabled);

  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState<LearnerProfile>("beginner");
  const [autoPlay, setAutoPlay] = useState(false);

  const saveAndNavigate = (
    selectedProfile: LearnerProfile,
    selectedAutoPlay: boolean,
    destination: "lesson" | "placement" | "dashboard"
  ) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const speakingByDefault = selectedProfile !== "heritage";
    studyContentRepository.saveOnboardingPreferences({
      completed: true,
      learnerProfile: selectedProfile,
      scriptAutoPlayAudio: selectedAutoPlay,
      scriptSpeakingEnabled: speakingByDefault,
    });
    setScriptAutoPlayAudio(selectedAutoPlay);
    setScriptSpeakingEnabled(speakingByDefault);

    if (destination === "placement") {
      router.replace("/alphabet/exam?mode=placement" as any);
      return;
    }
    if (destination === "lesson") {
      router.replace("/alphabet/lesson/script_01_letters_a?skipBriefing=1" as any);
      return;
    }
    router.replace("/(tabs)" as any);
  };

  const handleSkip = () => {
    saveAndNavigate("beginner", false, "dashboard");
  };

  const handleNext = () => {
    Haptics.selectionAsync();
    if (step + 1 < TOTAL_STEPS) {
      setStep((prev) => prev + 1);
      return;
    }
    saveAndNavigate(profile, autoPlay, profile === "reader" ? "placement" : "lesson");
  };

  const handleBack = () => {
    if (step === 0) return;
    Haptics.selectionAsync();
    setStep((prev) => Math.max(0, prev - 1));
  };

  const ctaLabel =
    step === 0 ? "Volgende" : profile === "reader" ? "Start leestest" : "Start mijn eerste les";

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <View style={styles.topRow}>
        <View style={styles.topSideLeft}>
          {step > 0 && (
            <Pressable onPress={handleBack} hitSlop={10} accessibilityLabel="Vorige stap">
              <ArrowLeft size={22} color={theme.textPrimary} />
            </Pressable>
          )}
        </View>

        <View style={styles.dotsCenterOverlay} pointerEvents="none">
          <View style={styles.dotsRow}>
            {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
              <View
                key={idx}
                style={[
                  styles.dot,
                  {
                    backgroundColor: idx <= step ? theme.primary : theme.border,
                    width: idx === step ? 24 : 8,
                  },
                ]}
              />
            ))}
          </View>
        </View>

        <Pressable onPress={handleSkip} hitSlop={10} accessibilityRole="button">
          <Text style={[styles.skipText, { color: theme.textSecondary }]}>Overslaan</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {step === 0 ? (
          <View style={styles.stepWrap}>
            <View
              style={[
                styles.heroVisualCard,
                { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.heroSerto, { color: theme.textPrimary }]}>
                {padSertoText("ܫܠܳܡܐ")}
              </Text>
              <Text style={[styles.heroLatin, { color: theme.primary }]}>Šlomo (Hallo)</Text>

              <View style={[styles.rtlRow, { backgroundColor: theme.primarySoft }]}>
                <MoveLeft size={16} color={theme.primary} strokeWidth={2.2} />
                <Text style={[styles.rtlText, { color: theme.primary }]}>
                  Lees van rechts naar links
                </Text>
              </View>
            </View>

            <Text style={[styles.kicker, { color: theme.primary }]}>WELKOM BIJ ZAYTO</Text>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              Leer stap voor stap Surayt lezen
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Je begint met kleine rondes van 2 tot 3 letters, helemaal op jouw eigen tempo.
            </Text>
          </View>
        ) : (
          <View style={styles.stepWrap}>
            <View style={[styles.iconBadge, { backgroundColor: theme.goldSoft }]}>
              <GraduationCap size={26} color={theme.saffron} />
            </View>
            <Text style={[styles.kicker, { color: theme.primary }]}>JOUW STARTPUNT</Text>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              Hoe bekend ben je met Surayt?
            </Text>

            <View style={styles.cardList}>
              {PROFILE_OPTIONS.map((opt) => {
                const selected = profile === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setProfile(opt.id);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    style={[
                      styles.choiceCard,
                      {
                        backgroundColor: selected ? theme.primarySoft : theme.surfaceElevated,
                        borderColor: selected ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <View style={styles.choiceTextWrap}>
                      <Text style={[styles.infoTitle, { color: theme.textPrimary }]}>
                        {opt.titleNl}
                      </Text>
                      <Text style={[styles.infoDesc, { color: theme.textSecondary }]}>
                        {opt.subtitleNl}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.radioCircle,
                        {
                          borderColor: selected ? theme.primary : theme.border,
                          backgroundColor: selected ? theme.primary : "transparent",
                        },
                      ]}
                    >
                      {selected && <Check size={14} color="#FFFFFF" />}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                setAutoPlay((prev) => !prev);
              }}
              accessibilityRole="switch"
              accessibilityState={{ checked: autoPlay }}
              style={[
                styles.audioToggleRow,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={[styles.audioIconCircle, { backgroundColor: theme.surfaceElevated }]}>
                {autoPlay ? (
                  <Volume2 size={16} color={theme.primary} />
                ) : (
                  <VolumeX size={16} color={theme.textSecondary} />
                )}
              </View>
              <View style={styles.choiceTextWrap}>
                <Text style={[styles.audioLabel, { color: theme.textPrimary }]}>
                  {autoPlay ? "Geluid speelt automatisch af" : "Geluid alleen als ik tik"}
                </Text>
                <Text style={[styles.audioSub, { color: theme.textSecondary }]}>
                  Tik om te wisselen
                </Text>
              </View>
            </Pressable>
          </View>
        )}
      </ScrollView>

      <View style={styles.bottomDock}>
        <Pressable
          onPress={handleNext}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: theme.primary, opacity: pressed ? 0.86 : 1 },
          ]}
        >
          <Text style={styles.primaryBtnText}>{ctaLabel}</Text>
          <ArrowRight size={17} color="#FFFFFF" />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
    position: "relative",
  },
  topSideLeft: { minWidth: 28, alignItems: "flex-start" },
  dotsCenterOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  dotsRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { height: 8, borderRadius: 4 },
  skipText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingBottom: 20,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  stepWrap: { alignItems: "center", width: "100%" },
  heroVisualCard: {
    width: "100%",
    borderRadius: 24,
    borderWidth: 1,
    paddingVertical: 26,
    paddingHorizontal: 20,
    alignItems: "center",
    marginBottom: 24,
  },
  heroSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 56,
    lineHeight: 84,
    paddingHorizontal: 14,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  heroLatin: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
    marginTop: 2,
    marginBottom: 14,
  },
  rtlRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  rtlText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  kicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 1.1,
    marginBottom: 6,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 23,
    lineHeight: 30,
    textAlign: "center",
    marginBottom: 10,
  },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    maxWidth: 310,
  },
  cardList: { width: "100%", gap: 10, marginTop: 8 },
  choiceCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
  },
  choiceTextWrap: { flex: 1 },
  infoTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14, marginBottom: 2 },
  infoDesc: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, lineHeight: 17 },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  audioToggleRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginTop: 14,
  },
  audioIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  audioLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  audioSub: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 11, marginTop: 1 },
  bottomDock: {
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 14,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 15,
    paddingHorizontal: 20,
    width: "100%",
  },
  primaryBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15, color: "#FFFFFF" },
});
