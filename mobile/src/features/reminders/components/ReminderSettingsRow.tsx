import { Keyboard } from "react-native";
import { Bell, BellOff } from "lucide-react-native";
import {
  NoticeBox,
  OpenSettingsButton,
  OptionSheet,
  OptionSheetSection,
  SettingsActionRow,
  SheetOptionRow,
} from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { useReminderSettings } from "../hooks/useReminderSettings";
import {
  ACTIVE_REMINDER_PRESETS,
  REMINDER_PRESETS,
  REMINDER_QUIET_HINT_NL,
  REMINDER_SAVE_FAILED_NL,
  REMINDER_SETTING_TITLE_NL,
} from "../model/reminderPresets";

type ReminderSheetProps = ReturnType<typeof useReminderSettings>;

function ReminderSheet(reminders: ReminderSheetProps) {
  return (
    <OptionSheet
      visible={reminders.isOpen}
      title={REMINDER_SETTING_TITLE_NL}
      hint={REMINDER_QUIET_HINT_NL}
      onClose={reminders.close}
    >
      <OptionSheetSection>
        {ACTIVE_REMINDER_PRESETS.map((preset) => (
          <SheetOptionRow
            key={preset}
            title={REMINDER_PRESETS[preset].titleNl}
            subtitle={REMINDER_PRESETS[preset].timeNl}
            selected={reminders.preset === preset}
            accessibilityRole="radio"
            disabled={reminders.busy}
            onPress={() => reminders.select(preset)}
          />
        ))}
        <SheetOptionRow
          title="Uit"
          selected={reminders.preset === "off"}
          accessibilityRole="radio"
          disabled={reminders.busy}
          onPress={() => reminders.select("off")}
        />
      </OptionSheetSection>
      {reminders.isBlockedNoticeVisible ? (
        <NoticeBox
          tone="neutral"
          live
          action={<OpenSettingsButton onPress={reminders.openDeviceSettings} />}
        >
          Meldingen staan uit op dit toestel. Zet ze aan in je toestelinstellingen, dan onthoudt
          Zayto je keuze.
        </NoticeBox>
      ) : null}
      {reminders.saveFailed ? (
        <NoticeBox tone="warning" live>
          {REMINDER_SAVE_FAILED_NL}
        </NoticeBox>
      ) : null}
    </OptionSheet>
  );
}

/** Settings row with its sheet for choosing when Zayto may remind the learner. */
export function ReminderSettingsRow() {
  const theme = useSuryoyeTheme();
  const reminders = useReminderSettings();
  const Icon = reminders.preset === "off" || reminders.statusText ? BellOff : Bell;

  return (
    <>
      <SettingsActionRow
        icon={<Icon size={19} color={theme.textSecondary} />}
        label={REMINDER_SETTING_TITLE_NL}
        sublabel={reminders.summary}
        alert={reminders.statusText}
        onPress={() => {
          Keyboard.dismiss();
          reminders.open();
        }}
      />
      <ReminderSheet {...reminders} />
    </>
  );
}
