import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Ear,
  GraduationCap,
  Volume2,
  VolumeX,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { LearnerProfile, studyContentRepository } from "../../core/db/repositories";
import { useAppStore } from "../../store/useAppStore";
import { useSuryoyeTheme } from "../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";

const TOTAL_STEPS = 3;

interface ProfileOption {
  id: LearnerProfile;
  titleNl: string;
  subtitleNl: string;
}

const PROFILE_OPTIONS: ProfileOption[] = [
  {
    id: "beginner",
    titleNl: "Ik ben helemaal nieuw",
    subtitleNl: "Start rustig met de eerste letters, vorm en klank stap voor stap.",
  },
  {
    id: "heritage",
    titleNl: "Ik spreek of versta al Surayt",
    subtitleNl: "Koppel bekende klanken aan het Serto-schrift met direct alfabetoverzicht.",
  },
  {
    id: "reader",
    titleNl: "Ik kan Serto al lezen",
    subtitleNl: "Doe een korte leestest om Fase 1 over te slaan en direct met woorden te beginnen.",
  },
];

const SERTO_PRINCIPLES = [
  {
    badge: "22",
    titleNl: "22 basisletters",
    descNl: "Je leert ze in 3 korte lessen van steeds 2 tot 3 letters tegelijk.",
  },
  {
    badge: "←",
    titleNl: "Lezen van rechts naar links",
    descNl: "Serto lees en schrijf je van rechts naar links. We oefenen dit stap voor stap.",
  },
  {
    badge: "ܒܰ",
    titleNl: "Losse klinkertekens",
    descNl: "Klinkers staan als kleine tekens boven of onder een letter en komen pas in les 5.",
  },
];

export default function OnboardingScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const setScriptAutoPlayAudio = useAppStore((s) => s.setScriptAutoPlayAudio);

  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState<LearnerProfile>("beginner");
  const [autoPlay, setAutoPlay] = useState(false);

  const finishOnboarding = (selectedProfile: LearnerProfile, selectedAutoPlay: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    studyContentRepository.saveOnboardingPreferences({
      completed: true,
      learnerProfile: selectedProfile,
      scriptAutoPlayAudio: selectedAutoPlay,
    });
    setScriptAutoPlayAudio(selectedAutoPlay);

    if (selectedProfile === "reader") {
      router.replace("/alphabet/exam?mode=placement" as any);
      return;
    }
    if (selectedProfile === "heritage") {
      router.replace("/(tabs)" as any);
      return;
    }
    router.replace("/(tabs)" as any);
  };

  const handleSkip = () => {
    finishOnboarding("beginner", false);
  };

  const handleNext = () => {
    Haptics.selectionAsync();
    if (step + 1 < TOTAL_STEPS) {
      setStep((prev) => prev + 1);
      return;
    }
    finishOnboarding(profile, autoPlay);
  };

  const handleBack = () => {
    if (step === 0) return;
    Haptics.selectionAsync();
    setStep((prev) => Math.max(0, prev - 1));
  };

  const ctaLabel =
    step + 1 < TOTAL_STEPS
      ? "Volgende"
      : profile === "reader"
        ? "Naar leestest"
        : "Start met Zayto";

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <View style={styles.topRow}>
        {step > 0 ? (
          <Pressable onPress={handleBack} hitSlop={10} accessibilityLabel="Vorige stap">
            <ArrowLeft size={22} color={theme.textPrimary} />
          </Pressable>
        ) : (
          <View style={styles.topSpacer} />
        )}

        <View style={styles.dotsRow}>
          {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
            <View
              key={idx}
              style={[
                styles.dot,
                {
                  backgroundColor: idx <= step ? theme.primary : theme.border,
                  width: idx === step ? 22 : 8,
                },
              ]}
            />
          ))}
        </View>

        <Pressable onPress={handleSkip} hitSlop={10} accessibilityRole="button">
          <Text style={[styles.skipText, { color: theme.textSecondary }]}>Overslaan</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {step === 0 && (
          <View style={styles.stepWrap}>
            <View style={[styles.iconBadge, { backgroundColor: theme.primarySoft }]}>
              <Compass size={28} color={theme.primary} />
            </View>
            <Text style={[styles.kicker, { color: theme.primary }]}>WELKOM BIJ ZAYTO</Text>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              Zo leer je stap voor stap Surayt lezen
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Surayt wordt geschreven in het West-Syrische Serto-schrift. Je bouwt rustig op:
              eerst losse letters, daarna verbinden, klinkers en echte woorden.
            </Text>

            <View style={styles.cardList}>
              {SERTO_PRINCIPLES.map((item) => (
                <View
                  key={item.titleNl}
                  style={[
                    styles.infoCard,
                    { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                  ]}
                >
                  <View style={[styles.principleBadge, { backgroundColor: theme.primarySoft }]}>
                    <Text
                      style={[
                        item.badge === "ܒܰ" ? styles.principleBadgeSerto : styles.principleBadgeText,
                        { color: theme.primary },
                      ]}
                    >
                      {item.badge === "ܒܰ" ? padSertoText(item.badge) : item.badge}
                    </Text>
                  </View>
                  <View style={styles.infoTextWrap}>
                    <Text style={[styles.infoTitle, { color: theme.textPrimary }]}>
                      {item.titleNl}
                    </Text>
                    <Text style={[styles.infoDesc, { color: theme.textSecondary }]}>
                      {item.descNl}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {step === 1 && (
          <View style={styles.stepWrap}>
            <View style={[styles.iconBadge, { backgroundColor: theme.goldSoft }]}>
              <GraduationCap size={28} color={theme.saffron} />
            </View>
            <Text style={[styles.kicker, { color: theme.primary }]}>JOUW STARTPUNT</Text>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              Hoe bekend ben je met Surayt?
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Kies wat bij je past. Je kunt later altijd alles vrij bekijken of oefenen.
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
          </View>
        )}

        {step === 2 && (
          <View style={styles.stepWrap}>
            <View style={[styles.iconBadge, { backgroundColor: theme.oliveSoft }]}>
              <Ear size={28} color={theme.olive} />
            </View>
            <Text style={[styles.kicker, { color: theme.primary }]}>JOUW TEMPO EN GELUID</Text>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              Wanneer mag geluid afspelen?
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Je bepaalt altijd zelf het tempo. In elke les kun je rustig terugbladeren en het
              hele alfabet als naslag openen.
            </Text>

            <View style={styles.cardList}>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync();
                  setAutoPlay(false);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: !autoPlay }}
                style={[
                  styles.choiceCard,
                  {
                    backgroundColor: !autoPlay ? theme.primarySoft : theme.surfaceElevated,
                    borderColor: !autoPlay ? theme.primary : theme.border,
                  },
                ]}
              >
                <View style={[styles.audioIconCircle, { backgroundColor: theme.surface }]}>
                  <VolumeX size={18} color={theme.textPrimary} />
                </View>
                <View style={styles.choiceTextWrap}>
                  <Text style={[styles.infoTitle, { color: theme.textPrimary }]}>
                    Alleen als ik tik (aanbevolen)
                  </Text>
                  <Text style={[styles.infoDesc, { color: theme.textSecondary }]}>
                    Geen onverwacht geluid onderweg. Tik op een letter om te luisteren.
                  </Text>
                </View>
              </Pressable>

              <Pressable
                onPress={() => {
                  Haptics.selectionAsync();
                  setAutoPlay(true);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: autoPlay }}
                style={[
                  styles.choiceCard,
                  {
                    backgroundColor: autoPlay ? theme.primarySoft : theme.surfaceElevated,
                    borderColor: autoPlay ? theme.primary : theme.border,
                  },
                ]}
              >
                <View style={[styles.audioIconCircle, { backgroundColor: theme.surface }]}>
                  <Volume2 size={18} color={theme.primary} />
                </View>
                <View style={styles.choiceTextWrap}>
                  <Text style={[styles.infoTitle, { color: theme.textPrimary }]}>
                    Automatisch afspelen
                  </Text>
                  <Text style={[styles.infoDesc, { color: theme.textSecondary }]}>
                    Elke nieuwe letter wordt direct uitgesproken zodra de kaart opent.
                  </Text>
                </View>
              </Pressable>
            </View>

            <View
              style={[
                styles.tipBanner,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <BookOpen size={16} color={theme.textSecondary} />
              <Text style={[styles.tipBannerText, { color: theme.textSecondary }]}>
                Je kunt het volledige alfabetoverzicht op elk moment met een tik openen.
              </Text>
            </View>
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
    paddingVertical: 12,
  },
  topSpacer: { width: 22 },
  dotsRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { height: 8, borderRadius: 4 },
  skipText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingBottom: 20,
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  stepWrap: { alignItems: "center" },
  iconBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  kicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 1.1,
    marginBottom: 6,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 22,
    lineHeight: 29,
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginBottom: 20,
    maxWidth: 340,
  },
  cardList: { width: "100%", gap: 10 },
  infoCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  principleBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  principleBadgeText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 17 },
  principleBadgeSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 24,
    lineHeight: 34,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  infoTextWrap: { flex: 1 },
  infoTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14, marginBottom: 2 },
  infoDesc: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, lineHeight: 18 },
  choiceCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
  },
  choiceTextWrap: { flex: 1 },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  audioIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  tipBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 14,
    width: "100%",
  },
  tipBannerText: {
    flex: 1,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  bottomDock: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 20,
    width: "100%",
  },
  primaryBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15, color: "#FFFFFF" },
});
