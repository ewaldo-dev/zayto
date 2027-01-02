import React from "react";
import { Keyboard, StyleSheet, Text } from "react-native";
import {
  AlertTriangle,
  BookOpen,
  CloudUpload,
  FileText,
  HardDrive,
  Info,
  LifeBuoy,
  MessageSquarePlus,
  MicOff,
  Scale,
  ShieldCheck,
  Smartphone,
  Star,
} from "lucide-react-native";
import {
  NoticeBox,
  OpenSettingsButton,
  Pill,
  SettingsActionRow,
  SettingsToggleRow,
} from "@suryoye-ui";
import {
  PREFERENCE_PAUSED_HINT_NL,
  PREFERENCE_PAUSED_STATUS_NL,
  SCRIPT_MODE_SCOPE_SUBLABEL_NL,
  SCRIPT_MODE_SETTING_TITLE_NL,
} from "../../core/config/learningPreferencesCopy";
import { LEGAL_URLS, SOURCE_URLS } from "../../core/config/legalUrls";
import { getScriptDisplayModeSummaryNl } from "../../core/config/scriptDisplayModeOptions";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { BACKUP_SCREEN_TITLE_NL } from "../backup/model/backupCopy";
import { StartPointSettingsRow } from "../start-point/components/StartPointSettingsRow";
import { DailyPracticeSection } from "./components/DailyPracticeSection";
import { ExamLevelSettingsRow } from "./components/ExamLevelSettingsRow";
import {
  SkippedCheckSettingsRow,
  useHasSkippedChapters,
} from "./components/SkippedCheckSettingsRow";
import { GitHubIcon } from "./components/GitHubIcon";
import { ScriptModeSheet } from "./components/ScriptModeSheet";
import { SettingsSearchLayout } from "./components/SettingsSearchLayout";
import { SettingsSection } from "./components/SettingsSection";
import { SoundAndSpeakingSection } from "./components/SoundAndSpeakingSection";
import { SpeakingModeSheet } from "./components/SpeakingModeSheet";
import { useSettingsController } from "./hooks/useSettingsController";
import { useSettingsSearch } from "./hooks/useSettingsSearch";
import { getAvailableSettingsRows, SETTINGS_SECTION_TITLES_NL } from "./model/settingsSearchIndex";

/**
 * Grouped settings screen (/settings) hosting feedback controls, privacy
 * toggles, hosted legal documents, attribution links, and open-source notices.
 */
export default function SettingsScreen() {
  const [hasSkippedChapters, refreshHasSkippedChapters] = useHasSkippedChapters();
  const theme = useSuryoyeTheme();
  const ctrl = useSettingsController();
  const search = useSettingsSearch(
    getAvailableSettingsRows({
      isWeb: ctrl.isWeb,
      hasSkippedChapters,
      canReviewInStore: ctrl.canReviewInStore,
    })
  );
  const { shows } = search;
  /** For rows that open a sheet or a page: the keyboard would stay on top of it. */
  const closingKeyboard = (open: () => void) => () => {
    Keyboard.dismiss();
    open();
  };
  const pausedAlert = ctrl.reviewSilentMode
    ? `${PREFERENCE_PAUSED_STATUS_NL}. ${PREFERENCE_PAUSED_HINT_NL}.`
    : undefined;
  const scriptModeSublabel = `${getScriptDisplayModeSummaryNl(ctrl.scriptMode)}. ${SCRIPT_MODE_SCOPE_SUBLABEL_NL}.`;

  return (
    <>
      <SettingsSearchLayout search={search}>
        <SettingsSection title={SETTINGS_SECTION_TITLES_NL.lessons}>
          {shows("scriptMode") ? (
            <SettingsActionRow
              icon={<BookOpen size={19} color={theme.textSecondary} />}
              label={SCRIPT_MODE_SETTING_TITLE_NL}
              sublabel={scriptModeSublabel}
              onPress={closingKeyboard(ctrl.openScriptModeSheet)}
            />
          ) : null}
          {shows("startPoint") ? (
            <StartPointSettingsRow onStartPointChanged={refreshHasSkippedChapters} />
          ) : null}
          {shows("examLevel") ? <ExamLevelSettingsRow /> : null}
          {shows("skippedCheck") ? <SkippedCheckSettingsRow /> : null}
        </SettingsSection>

        <SoundAndSpeakingSection ctrl={ctrl} pausedAlert={pausedAlert} shows={shows} />

        {ctrl.micRevokedNotice && shows("speakingMode") ? (
          <NoticeBox
            tone="warning"
            icon={<MicOff size={15} color={theme.warningText} />}
            action={
              !ctrl.micCanAskAgain ? (
                <OpenSettingsButton onPress={ctrl.openMicSettings} />
              ) : undefined
            }
          >
            {ctrl.micCanAskAgain
              ? "Microfoontoegang is nog niet verleend voor spreekopdrachten."
              : "Microfoontoegang staat uit in je toestelinstellingen."}
          </NoticeBox>
        ) : null}

        <DailyPracticeSection shows={shows} />

        <SettingsSection title={SETTINGS_SECTION_TITLES_NL.progress}>
          {shows("backup") ? (
            <SettingsActionRow
              icon={<HardDrive size={19} color={theme.primaryText} />}
              label={BACKUP_SCREEN_TITLE_NL}
              sublabel="Zelf opslaan en terugzetten"
              alert={ctrl.backupStatusText}
              onPress={closingKeyboard(ctrl.openBackup)}
            />
          ) : null}
        </SettingsSection>

        <SettingsSection title={SETTINGS_SECTION_TITLES_NL.help}>
          {shows("feedback") ? (
            <SettingsActionRow
              icon={<MessageSquarePlus size={19} color={theme.primaryText} />}
              label="Feedback of fout melden"
              sublabel={
                ctrl.isWeb
                  ? "Meld een fout, vertaling of idee"
                  : "Meld een fout, vertaling of idee (of schud met je telefoon)"
              }
              onPress={closingKeyboard(ctrl.requestOpenFeedbackModal)}
            />
          ) : null}
          {shows("shakeFeedback") ? (
            <SettingsToggleRow
              icon={<Smartphone size={19} color={theme.textSecondary} />}
              label="Schudden voor feedback"
              value={ctrl.shakeEnabled}
              onValueChange={ctrl.handleToggleShake}
            />
          ) : null}
          {shows("support") ? (
            <SettingsActionRow
              icon={<LifeBuoy size={19} color={theme.textSecondary} />}
              label="Ondersteuning"
              onPress={closingKeyboard(() => ctrl.openUrl(LEGAL_URLS.support))}
              trailing="external"
            />
          ) : null}
        </SettingsSection>

        {!search.isSearching && ctrl.pendingCount > 0 ? (
          <NoticeBox tone="warning" icon={<CloudUpload size={15} color={theme.warningText} />}>
            {ctrl.pendingCount === 1
              ? "1 melding wacht op internet"
              : `${ctrl.pendingCount} meldingen wachten op internet`}
          </NoticeBox>
        ) : null}

        {!search.isSearching && ctrl.failedCount > 0 ? (
          <NoticeBox
            tone="error"
            live
            icon={<AlertTriangle size={15} color={theme.errorText} />}
            action={
              <Pill
                label={ctrl.retrying ? "Bezig..." : "Opnieuw"}
                size="sm"
                tone="error"
                bordered
                disabled={ctrl.retrying}
                onPress={ctrl.handleRetryFailed}
              />
            }
          >
            {ctrl.failedCount === 1
              ? "1 melding kon niet worden verstuurd"
              : `${ctrl.failedCount} meldingen konden niet worden verstuurd`}
          </NoticeBox>
        ) : null}

        <SettingsSection title={SETTINGS_SECTION_TITLES_NL.about}>
          {shows("storeReview") ? (
            <SettingsActionRow
              icon={<Star size={19} color={theme.primaryText} />}
              label={ctrl.storeReviewCopy.ctaTitle}
              sublabel={ctrl.storeReviewCopy.ctaSubtitle}
              onPress={closingKeyboard(ctrl.openStoreReview)}
              trailing="external"
            />
          ) : null}
          {shows("about") ? (
            <SettingsActionRow
              icon={<Info size={19} color={theme.textSecondary} />}
              label="Over Zayto en bronnen"
              onPress={closingKeyboard(ctrl.openAbout)}
            />
          ) : null}
          {shows("licenses") ? (
            <SettingsActionRow
              icon={<BookOpen size={19} color={theme.textSecondary} />}
              label="Open-source licenties"
              onPress={closingKeyboard(ctrl.openLicenses)}
            />
          ) : null}
          {shows("sourceCode") ? (
            <SettingsActionRow
              icon={<GitHubIcon color={theme.textSecondary} />}
              label="Broncode op GitHub"
              sublabel="Zayto is open source"
              onPress={closingKeyboard(() => ctrl.openUrl(SOURCE_URLS.githubRepo))}
              trailing="external"
            />
          ) : null}
        </SettingsSection>

        <SettingsSection title={SETTINGS_SECTION_TITLES_NL.privacy}>
          {shows("crashReports") ? (
            <SettingsToggleRow
              icon={<ShieldCheck size={19} color={theme.textSecondary} />}
              label="Anonieme crashrapporten"
              sublabel="Helpt fouten oplossen via Sentry EU (zonder persoonsgegevens)"
              note="Ben je jonger dan 16 jaar? Vraag eerst toestemming aan een ouder of verzorger."
              alert={
                ctrl.needsRestart
                  ? "Volledige crashrapportage is actief na opnieuw opstarten van de app."
                  : undefined
              }
              value={ctrl.crashReportingEnabled}
              onValueChange={ctrl.handleToggleCrashReporting}
            />
          ) : null}
          {shows("privacyPolicy") ? (
            <SettingsActionRow
              icon={<FileText size={19} color={theme.textSecondary} />}
              label="Privacyverklaring"
              onPress={closingKeyboard(() => ctrl.openUrl(LEGAL_URLS.privacyPolicy))}
              trailing="external"
            />
          ) : null}
          {shows("terms") ? (
            <SettingsActionRow
              icon={<Scale size={19} color={theme.textSecondary} />}
              label="Gebruikersvoorwaarden"
              onPress={closingKeyboard(() => ctrl.openUrl(LEGAL_URLS.termsOfUse))}
              trailing="external"
            />
          ) : null}
        </SettingsSection>

        {search.isSearching ? null : (
          <Text style={[styles.versionFooter, { color: theme.textMuted }]}>
            {`Zayto versie ${ctrl.appVersion}`}
          </Text>
        )}
      </SettingsSearchLayout>

      <SpeakingModeSheet
        visible={ctrl.speakingSheetOpen}
        speakingMode={ctrl.scriptSpeakingMode}
        isWeb={ctrl.isWeb}
        micDenied={ctrl.micDenied}
        canAskAgain={ctrl.micCanAskAgain}
        micRequesting={ctrl.micRequesting}
        onSelectSpeakingMode={(mode) => {
          void ctrl.handleSelectSpeakingMode(mode);
        }}
        onOpenSettings={ctrl.openMicSettings}
        onClose={ctrl.closeSpeakingSheet}
      />
      <ScriptModeSheet
        visible={ctrl.scriptModeSheetOpen}
        scriptMode={ctrl.scriptMode}
        onSelectScriptMode={ctrl.handleSelectScriptMode}
        onClose={ctrl.closeScriptModeSheet}
      />
    </>
  );
}

const styles = StyleSheet.create({
  versionFooter: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    textAlign: "center",
    marginTop: 4,
  },
});
