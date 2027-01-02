import { Platform } from "react-native";
import {
  PROGRESS_BACKUP_SCHEMA_VERSION,
  ProgressBackupPayload,
  serializeProgressBackup,
} from "../../../src/core/backup/progressBackupModel";
import {
  applyProgressImport,
  buildExportFileName,
  exportProgressToFile,
  getSetAsideCopyCandidate,
  MAX_IMPORT_FILE_BYTES,
  pickProgressImport,
  readImportCandidate,
} from "../../../src/core/backup/progressBackupTransfer";

const mockPickFile = jest.fn();
const mockPickDirectory = jest.fn();
jest.mock("expo-file-system", () => ({
  File: { pickFileAsync: (...args: unknown[]) => mockPickFile(...args) },
  Directory: { pickDirectoryAsync: (...args: unknown[]) => mockPickDirectory(...args) },
}));

const mockSaveTextDocument = jest.fn();
jest.mock("../../../src/core/backup/zaytoFilesModule", () => ({
  saveTextDocument: (...args: unknown[]) => mockSaveTextDocument(...args),
}));

const mockOrder: string[] = [];
jest.mock("../../../src/engine/learningPathTransition", () => ({
  runLearningPathTransition: () => mockOrder.push("transition"),
}));
const mockWriteSafetyCopy = jest.fn<string | null, [string, number]>();
const mockPrune = jest.fn();
const mockSetAside = jest.fn<string[], []>(() => []);
const mockMoveAside = jest.fn((_nowMs: number) => true);
const mockSetRestoreIssue = jest.fn();
const mockIsAwaitingChoice = jest.fn(() => false);
jest.mock("../../../src/core/backup/progressBackupStorage", () => ({
  writeVerifiedSafetyCopy: (content: string, nowMs: number) => {
    mockOrder.push("safety");
    return mockWriteSafetyCopy(content, nowMs);
  },
  pruneSafetyCopies: (name: string) => mockPrune(name),
  readLatestSafetyCopy: () => null,
  readSetAsideCopies: () => mockSetAside(),
  readBackupSnapshotFile: () => null,
}));

const mockSync = jest.fn();
jest.mock("../../../src/core/backup/progressBackupService", () => ({
  isSnapshotAwaitingChoice: () => mockIsAwaitingChoice(),
  moveWaitingSnapshotAside: (nowMs: number) => mockMoveAside(nowMs),
  syncProgressBackupSnapshot: (...args: unknown[]) => {
    mockOrder.push("snapshot");
    return mockSync(...args);
  },
}));

const mockExportSnapshot = jest.fn();
const mockRestore = jest.fn();
const mockSetManualExport = jest.fn();
jest.mock("../../../src/core/db/repositories", () => ({
  progressBackupRepository: {
    exportProgressSnapshot: (nowMs: number) => mockExportSnapshot(nowMs),
    restoreProgressSnapshot: (...args: unknown[]) => {
      mockOrder.push("restore");
      return mockRestore(...args);
    },
    getRestoreIssue: () => "restore_available",
    setRestoreIssue: (issue: string | null) => mockSetRestoreIssue(issue),
    setLastManualExportAtMs: (nowMs: number) => mockSetManualExport(nowMs),
  },
}));

function makePayload(xpEarned: number): ProgressBackupPayload {
  return {
    schemaVersion: PROGRESS_BACKUP_SCHEMA_VERSION,
    exportedAtMs: 1700000000000,
    srsCards: [],
    srsReviewLogs: [],
    dailyActivity:
      xpEarned > 0
        ? [
            {
              dateIso: "2026-12-28",
              studySeconds: 90,
              reviewsCompleted: 2,
              lessonsCompleted: 1,
              xpEarned,
            },
          ]
        : [],
    examResults: [],
    studyMilestones: [],
    speakingProgress: [],
    appMeta: [],
  };
}

describe("progressBackupTransfer", () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    mockOrder.length = 0;
    (Platform as { OS: string }).OS = "android";
    mockExportSnapshot.mockReturnValue(makePayload(40));
    mockRestore.mockReset();
    mockWriteSafetyCopy.mockReturnValue("before-restore-1.json");
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    (Platform as { OS: string }).OS = originalOs;
    jest.restoreAllMocks();
  });

  test.each(["cancelled", "failed", "unverified"] as const)(
    "never records an export that was %s",
    async (outcome) => {
      mockSaveTextDocument.mockResolvedValue(outcome);
      expect(await exportProgressToFile(1000)).toBe(outcome);
      expect(mockSetManualExport).not.toHaveBeenCalled();
    }
  );

  test("records a verified export with content straight from the database", async () => {
    mockSaveTextDocument.mockResolvedValue("saved");
    expect(await exportProgressToFile(1000)).toBe("saved");
    expect(mockSaveTextDocument).toHaveBeenCalledWith(
      buildExportFileName(1000),
      "application/json",
      serializeProgressBackup(makePayload(40))
    );
    expect(mockSetManualExport).toHaveBeenCalledWith(1000);
  });

  test("does not open the save screen without progress", async () => {
    mockExportSnapshot.mockReturnValue(makePayload(0));
    expect(await exportProgressToFile(1000)).toBe("empty");
    expect(mockSaveTextDocument).not.toHaveBeenCalled();
  });

  test("fails and removes the iOS file when read-back differs", async () => {
    (Platform as { OS: string }).OS = "ios";
    const file = { writeSync: jest.fn(), textSync: () => "truncated", delete: jest.fn() };
    mockPickDirectory.mockResolvedValue({ createFile: () => file });
    expect(await exportProgressToFile(1000)).toBe("failed");
    expect(file.delete).toHaveBeenCalledTimes(1);
  });

  test("tells a closed iOS folder picker apart from a real error", async () => {
    (Platform as { OS: string }).OS = "ios";
    mockPickDirectory.mockRejectedValueOnce(
      Object.assign(new Error("closed"), { code: "ERR_FILE_PICKING_CANCELLED" })
    );
    expect(await exportProgressToFile(1000)).toBe("cancelled");
    mockPickDirectory.mockRejectedValueOnce(new Error("no access"));
    expect(await exportProgressToFile(1000)).toBe("failed");
  });

  test("skips damaged copies that were moved aside", () => {
    mockSetAside.mockReturnValueOnce(["{oops", serializeProgressBackup(makePayload(75))]);
    expect(getSetAsideCopyCandidate()).toMatchObject({ status: "ready", summary: { totalXp: 75 } });
    expect(getSetAsideCopyCandidate()).toBeNull();
  });

  test("classifies damaged, newer, empty, and oversized files", async () => {
    const damaged = { ...makePayload(40), dailyActivity: [{ dateIso: 12 }] };
    const newer = { ...makePayload(40), schemaVersion: PROGRESS_BACKUP_SCHEMA_VERSION + 1 };
    expect(readImportCandidate("{oops")).toEqual({ status: "error", error: "invalid" });
    expect(readImportCandidate(JSON.stringify(damaged))).toEqual({
      status: "error",
      error: "invalid",
    });
    expect(readImportCandidate(JSON.stringify(newer))).toEqual({
      status: "error",
      error: "newer_version",
    });
    expect(readImportCandidate(serializeProgressBackup(makePayload(0)))).toEqual({
      status: "error",
      error: "empty",
    });

    const text = jest.fn();
    mockPickFile.mockResolvedValue({
      canceled: false,
      result: { size: MAX_IMPORT_FILE_BYTES + 1, text },
    });
    expect(await pickProgressImport()).toEqual({ status: "error", error: "too_large" });
    expect(text).not.toHaveBeenCalled();
  });

  test("stores a safety copy before replacing existing progress", () => {
    expect(applyProgressImport(makePayload(90), 1)).toBe("restored");
    expect(mockOrder).toEqual(["safety", "restore", "transition", "snapshot"]);
    expect(mockRestore).toHaveBeenCalledWith(makePayload(90), "import");
    expect(mockPrune).toHaveBeenCalledWith("before-restore-1.json");
  });

  test("moves a waiting automatic copy aside instead of overwriting it", () => {
    mockIsAwaitingChoice.mockReturnValueOnce(true);
    expect(applyProgressImport(makePayload(90), 1)).toBe("restored");
    expect(mockMoveAside).toHaveBeenCalledWith(1);
    expect(mockSync).toHaveBeenCalledTimes(1);
  });

  test("keeps automatic writes paused when the waiting copy cannot be moved", () => {
    mockIsAwaitingChoice.mockReturnValueOnce(true);
    mockMoveAside.mockReturnValueOnce(false);
    expect(applyProgressImport(makePayload(90), 1)).toBe("restored");
    expect(mockSetRestoreIssue).toHaveBeenCalledWith("restore_available");
    expect(mockSync).not.toHaveBeenCalled();
  });

  test("changes nothing when the safety copy cannot be verified", () => {
    mockWriteSafetyCopy.mockReturnValue(null);
    expect(applyProgressImport(makePayload(90), 1)).toBe("safety_copy_failed");
    expect(mockRestore).not.toHaveBeenCalled();
  });

  test("keeps older safety copies when the restore rolls back", () => {
    mockRestore.mockImplementation(() => {
      throw new Error("rolled back");
    });
    expect(applyProgressImport(makePayload(90), 1)).toBe("failed");
    expect(mockPrune).not.toHaveBeenCalled();
    expect(mockSync).not.toHaveBeenCalled();
  });
});
