import { formatBackupTimestampRelative } from "../../../core/backup/backupTimestampFormatter";
import type { LinkProgressFileResult } from "../../../core/backup/linkedProgressFile";
import type {
  BackupRestoreIssue,
  LinkedFileError,
  LinkedProgressFile,
} from "../../../core/backup/progressBackupModel";
import type {
  ProgressExportResult,
  ProgressImportError,
  ProgressImportResult,
  ProgressSummary,
} from "../../../core/backup/progressBackupTransfer";

export const BACKUP_SCREEN_TITLE_NL = "Voortgang bewaren";
export const UNINSTALL_WARNING_NL = "Verwijder je Zayto, sla dan eerst een bestand op.";
export const BETA_REINSTALL_WARNING_NL =
  "De definitieve versie kan deze beta niet bijwerken. Je moet de beta eerst verwijderen. Sla nu je voortgang op.";
export const DASHBOARD_NOTICE_NL =
  "Verwijder je Zayto of wissel je van telefoon? Sla eerst je voortgang op.";
export const LINKED_UNINSTALL_WARNING_NL =
  "Verwijder je Zayto? Controleer dan eerst of je bestand hieronder is bijgewerkt en buiten Zayto staat.";
export const DASHBOARD_LINKED_FILE_ERROR_NL =
  "Je voortgangsbestand kon niet worden bijgewerkt. Controleer of het nog op dezelfde plek staat.";
export const RESTORE_FILE_LABEL_NL = "Terugzetten uit bestand";
export const NO_FILE_LABEL_NL = "Ik heb geen bestand";
export const NO_FILE_WARNING_NL = `Kies je '${NO_FILE_LABEL_NL}' en begin je opnieuw, dan kan een oudere automatische kopie worden vervangen.`;
export const RESTORE_ISSUE_HINT_NL =
  "Je automatische kopie kon niet worden teruggezet. De uitleg staat ook bij Instellingen, onder Voortgang bewaren.";

interface AutomaticCopyStatusInput {
  isIos: boolean;
  enabled: boolean;
  lastWrittenAtMs: number | null;
  nowMs?: number;
}

/**
 * Describes only what the app can know: when the local copy was written, never whether
 * Google or Apple picked it up.
 */
export function describeAutomaticCopy({
  isIos,
  enabled,
  lastWrittenAtMs,
  nowMs,
}: AutomaticCopyStatusInput): string {
  if (!enabled) return "Uitgeschakeld.";
  const written =
    lastWrittenAtMs === null
      ? "Nog geen lokale kopie. Die volgt na je eerste les."
      : `Lokale kopie gemaakt: ${formatBackupTimestampRelative(lastWrittenAtMs, nowMs)}.`;
  const limit = isIos
    ? "iCloud-back-up helpt alleen als je een iPhone instelt of herstelt, niet als je alleen Zayto opnieuw installeert."
    : "Zayto kan niet zien of Google die heeft opgehaald.";
  return lastWrittenAtMs === null && !isIos ? written : `${written} ${limit}`;
}

export const SAVE_OFFER_FOOTNOTE_NL =
  "Je vindt dit ook bij Instellingen, onder Voortgang bewaren. Het bestand is niet versleuteld.";

export function describeSaveOffer(totalXp: number, canLinkFile: boolean): string {
  const earned = totalXp > 0 ? `Je hebt al ${totalXp.toLocaleString("nl-NL")} XP verdiend. ` : "";
  return canLinkFile
    ? `${earned}Kies één keer een plek voor je bestand. Daarna werkt Zayto het vanzelf bij na elke les.`
    : `${earned}Sla je voortgang op als bestand, bijvoorbeeld in iCloud Drive. Doe dat opnieuw voordat je Zayto verwijdert of van telefoon wisselt.`;
}

export function describeLinkedFile(link: LinkedProgressFile | null, nowMs?: number): string {
  if (link === null) {
    return "Kies één keer een plek voor het bestand. Staat het alleen op je telefoon, dan ben je het kwijt als je telefoon kapotgaat.";
  }
  const updated =
    link.writtenAtMs === null
      ? "nog niet gecontroleerd"
      : formatBackupTimestampRelative(link.writtenAtMs, nowMs);
  return `${link.name}. Bijgewerkt: ${updated}.`;
}

export const LINKED_FILE_ERRORS_NL: Record<LinkedFileError, string> = {
  no_access:
    "Zayto kan het bestand niet meer bereiken. Misschien is het verplaatst, verwijderd of is er geen internet.",
  failed: "Bijwerken is mislukt. Controleer of er genoeg ruimte is.",
  unverified: "Het bestand is weggeschreven, maar Zayto kon het nog niet controleren.",
};

export const LINK_FILE_MESSAGES_NL: Record<
  Exclude<LinkProgressFileResult, "linked" | "cancelled">,
  string
> = {
  failed: "Instellen is niet gelukt. Probeer het opnieuw of kies een andere plek.",
  empty: "Dit kan zodra je je eerste les hebt gedaan.",
  not_supported: "Zayto mag een bestand op deze plek niet blijven bijwerken. Kies een andere plek.",
};

export const EXPORT_MESSAGES_NL: Record<Exclude<ProgressExportResult, "cancelled">, string> = {
  saved: "Opgeslagen en gecontroleerd. Bewaar het bestand ook buiten deze telefoon.",
  unverified:
    "Het bestand is weggeschreven, maar Zayto kon het niet controleren. Kijk of het op de gekozen plek staat.",
  failed: "Opslaan is niet gelukt. Controleer of er ruimte is of kies een andere plek.",
  empty: "Er is nog geen voortgang om op te slaan.",
};

export const IMPORT_ERROR_MESSAGES_NL: Record<ProgressImportError, string> = {
  too_large: "Dit bestand is te groot voor een voortgangsbestand van Zayto.",
  invalid: "Dit is geen geldig voortgangsbestand of het is beschadigd.",
  newer_version: "Dit bestand komt uit een nieuwere versie. Werk Zayto eerst bij.",
  empty: "In dit bestand staat geen voortgang.",
  read_failed: "Het bestand kon niet worden gelezen. Probeer het opnieuw.",
};

export const RESTORE_ERROR_MESSAGES_NL: Record<
  Exclude<ProgressImportResult, "restored">,
  string
> = {
  safety_copy_failed:
    "Je huidige voortgang kon niet eerst worden veiliggesteld. Er is niets gewijzigd.",
  failed: "Terugzetten is niet gelukt. Je huidige voortgang is niet gewijzigd.",
};

export const RESTORE_ISSUE_MESSAGES_NL: Record<BackupRestoreIssue, string> = {
  corrupt:
    "De automatische kopie kon niet worden gelezen. Heb je zelf een bestand opgeslagen, zet dat dan terug.",
  newer_version:
    "Er staat een kopie uit een nieuwere versie klaar. Werk Zayto bij om die terug te zetten.",
  restore_available: "Er staat een eerdere kopie van je voortgang klaar.",
};

export function describeProgressSummary(summary: ProgressSummary, nowMs?: number): string {
  const lessons = summary.lessonsCompleted === 1 ? "1 les" : `${summary.lessonsCompleted} lessen`;
  const exams =
    summary.examsPassed === 1 ? "1 toets behaald" : `${summary.examsPassed} toetsen behaald`;
  const date = formatBackupTimestampRelative(summary.exportedAtMs, nowMs);
  return `${summary.totalXp.toLocaleString("nl-NL")} XP, ${lessons}, ${exams}. Bijgewerkt ${date}.`;
}
