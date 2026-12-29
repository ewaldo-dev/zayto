import React from "react";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import BackupScreen from "../../../src/features/backup/BackupScreen";
import { describeAutomaticCopy } from "../../../src/features/backup/model/backupCopy";
import { useAppStore } from "../../../src/store/useAppStore";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: jest.fn(),
    replace: mockReplace,
    canGoBack: () => true,
    canDismiss: () => false,
  }),
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  SafeAreaView: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const mockExport = jest.fn();
const mockPick = jest.fn();
const mockApply = jest.fn();
const mockSetAside = jest.fn<unknown, []>(() => null);
jest.mock("../../../src/core/backup/progressBackupTransfer", () => ({
  exportProgressToFile: () => mockExport(),
  pickProgressImport: () => mockPick(),
  applyProgressImport: (payload: unknown) => mockApply(payload),
  getCurrentProgressSummary: () => ({
    exportedAtMs: 1700000000000,
    totalXp: 10,
    lessonsCompleted: 1,
    examsPassed: 0,
  }),
  getSafetyCopyCandidate: jest.fn(),
  getSetAsideCopyCandidate: () => mockSetAside(),
  getWaitingSnapshotCandidate: jest.fn(),
}));

const mockLink = jest.fn();
const mockUnlink = jest.fn();
jest.mock("../../../src/core/backup/linkedProgressFile", () => ({
  isLinkedProgressFileSupported: () => true,
  linkProgressFile: () => mockLink(),
  syncLinkedProgressFile: jest.fn(),
  unlinkProgressFile: () => mockUnlink(),
}));

jest.mock("../../../src/core/backup/progressBackupService", () => ({
  dismissRestoreIssue: jest.fn(),
  setCloudBackupEnabled: jest.fn(),
  syncProgressBackupSnapshot: jest.fn(),
}));
jest.mock("../../../src/core/backup/progressBackupStorage", () => ({ hasSafetyCopy: () => false }));
jest.mock("../../../src/core/db/repositories", () => ({
  progressBackupRepository: { getRestoreIssue: () => null },
}));
jest.mock("../../../src/features/backup/engine/hydrateStoreFlags", () => ({
  hydrateStoreFromReplacedProgress: jest.fn(),
}));

describe("BackupScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({
      cloudBackupEnabled: true,
      cloudBackupLastSyncedAtMs: null,
      cloudBackupWriteFailed: false,
      lastManualExportAtMs: null,
      linkedProgressFile: null,
    });
  });

  test("shows success only after a verified export", async () => {
    mockExport.mockResolvedValueOnce("failed").mockResolvedValueOnce("saved");
    const { getByTestId, getByText, queryByText } = await render(<BackupScreen />);
    expect(getByText("Verwijder je Zayto, sla dan eerst een bestand op.")).toBeTruthy();

    await fireEvent.press(getByTestId("backup-export"));
    await waitFor(() => expect(getByText(/Opslaan is niet gelukt/)).toBeTruthy());
    expect(queryByText(/Opgeslagen en gecontroleerd/)).toBeNull();
    expect(useAppStore.getState().lastManualExportAtMs).toBeNull();

    await fireEvent.press(getByTestId("backup-export"));
    await waitFor(() => expect(getByText(/Opgeslagen en gecontroleerd/)).toBeTruthy());
    expect(useAppStore.getState().lastManualExportAtMs).not.toBeNull();
  });

  test("restores only after the learner confirms the preview", async () => {
    const payload = { exportedAtMs: 1 };
    mockPick.mockResolvedValue({
      status: "ready",
      payload,
      summary: { exportedAtMs: 1700000000000, totalXp: 340, lessonsCompleted: 12, examsPassed: 2 },
    });
    mockApply.mockReturnValue("restored");
    const { getByTestId, getByText } = await render(<BackupScreen />);

    await fireEvent.press(getByTestId("backup-import"));
    await waitFor(() => expect(getByText(/340 XP, 12 lessen, 2 toetsen behaald/)).toBeTruthy());
    expect(getByText(/10 XP, 1 les, 0 toetsen behaald/)).toBeTruthy();
    expect(mockApply).not.toHaveBeenCalled();

    await fireEvent.press(getByTestId("restore-preview-confirm"));
    expect(mockApply).toHaveBeenCalledWith(payload);
    expect(mockReplace).toHaveBeenCalledWith("/welcome-back");
  });

  test("can open a copy that was moved aside", async () => {
    mockSetAside.mockReturnValue({
      status: "ready",
      payload: { exportedAtMs: 2 },
      summary: { exportedAtMs: 1700000000000, totalXp: 75, lessonsCompleted: 3, examsPassed: 0 },
    });
    const { getByText } = await render(<BackupScreen />);
    await fireEvent.press(getByText("Opzijgezette kopie bekijken"));
    expect(getByText(/75 XP, 3 lessen/)).toBeTruthy();
    mockSetAside.mockReturnValue(null);
  });

  test("does not count an unverified export as saved", async () => {
    mockExport.mockResolvedValueOnce("unverified");
    const { getByTestId, getByText } = await render(<BackupScreen />);
    await fireEvent.press(getByTestId("backup-export"));
    await waitFor(() => expect(getByText(/kon het niet controleren/)).toBeTruthy());
    expect(useAppStore.getState().lastManualExportAtMs).toBeNull();
  });

  test("links a file once and shows when it can no longer be reached", async () => {
    mockLink.mockResolvedValueOnce("not_supported");
    const { getByLabelText, getByText } = await render(<BackupScreen />);
    await fireEvent(getByLabelText("Bestand automatisch bijwerken"), "valueChange", true);
    await waitFor(() => expect(getByText(/Kies een andere plek/)).toBeTruthy());

    await act(async () => {
      useAppStore.setState({
        linkedProgressFile: {
          uri: "content://x",
          name: "zayto.json",
          signature: null,
          writtenAtMs: null,
          error: "no_access",
        },
      });
    });
    expect(getByText(/kan het bestand niet meer bereiken/)).toBeTruthy();
    expect(getByText("Andere plek kiezen")).toBeTruthy();
  });

  test("runs one action at a time across linking, saving, and restoring", async () => {
    let answer: (result: string) => void = () => undefined;
    mockLink.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const { getByLabelText, getByTestId, getByText, queryByText } = await render(<BackupScreen />);
    await fireEvent(getByLabelText("Bestand automatisch bijwerken"), "valueChange", true);
    await fireEvent.press(getByTestId("backup-export"));
    await fireEvent.press(getByTestId("backup-import"));
    expect(mockExport).not.toHaveBeenCalled();
    expect(mockPick).not.toHaveBeenCalled();

    await act(async () => answer("failed"));
    expect(getByText(/Instellen is niet gelukt/)).toBeTruthy();
    mockExport.mockResolvedValueOnce("saved");
    await fireEvent.press(getByTestId("backup-export"));
    await waitFor(() => expect(getByText(/Opgeslagen en gecontroleerd/)).toBeTruthy());
    expect(queryByText(/Instellen is niet gelukt/)).toBeNull();
  });

  test("a new action keeps the message about a file that cannot be reached", async () => {
    useAppStore.setState({
      linkedProgressFile: {
        uri: "content://x",
        name: "zayto.json",
        signature: null,
        writtenAtMs: 1,
        error: "no_access",
      },
    });
    mockExport.mockResolvedValueOnce("cancelled");
    const { getByTestId, getByText } = await render(<BackupScreen />);
    await fireEvent.press(getByTestId("backup-export"));
    expect(getByText(/kan het bestand niet meer bereiken/)).toBeTruthy();
  });

  test("never claims that Google or Apple stored the automatic copy", () => {
    const base = { enabled: true, lastWrittenAtMs: Date.now() };
    expect(describeAutomaticCopy({ ...base, isIos: false })).toContain(
      "Zayto kan niet zien of Google die heeft opgehaald."
    );
    expect(describeAutomaticCopy({ ...base, isIos: true })).toContain(
      "niet als je alleen Zayto opnieuw installeert."
    );
  });
});
