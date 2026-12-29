import { Platform } from "react-native";
import {
  PROGRESS_BACKUP_SCHEMA_VERSION,
  ProgressBackupPayload,
  serializeProgressBackup,
} from "../../../src/core/backup/progressBackupModel";

import {
  dismissRestoreIssue,
  markProgressBackupDirty,
  reconcileBackupOnStartup,
  resetProgressAndDeleteBackup,
  resetProgressBackupRuntimeState,
  setAfterSyncListener,
  setBackupWriteStatusListener,
  setCloudBackupEnabled,
  syncProgressBackupSnapshot,
} from "../../../src/core/backup/progressBackupService";

const mockFiles = new Map<string, string>();
const mockDirs = new Set<string>();
const mockMoveCalls: { from: string; to: string; options?: { overwrite?: boolean } }[] = [];
let mockWriteCount = 0;
let mockThrowOnWrite = false;
let mockThrowOnDelete = false;
let mockThrowOnMove = false;

jest.mock("expo-file-system", () => {
  class MockDirectory {
    public uri: string;
    constructor(base: { uri?: string } | string, name?: string) {
      const baseUri = typeof base === "string" ? base : (base?.uri ?? "file:///documents");
      this.uri = name ? `${baseUri}/${name}` : baseUri;
    }
    get exists(): boolean {
      return mockDirs.has(this.uri);
    }
    create(): void {
      mockDirs.add(this.uri);
    }
    delete(): void {
      for (const uri of [...mockFiles.keys()]) {
        if (uri.startsWith(`${this.uri}/`)) mockFiles.delete(uri);
      }
      mockDirs.delete(this.uri);
    }
  }

  class MockFile {
    public uri: string;
    constructor(base: { uri?: string } | string, name?: string) {
      const baseUri = typeof base === "string" ? base : (base?.uri ?? "file:///documents");
      this.uri = name ? `${baseUri}/${name}` : baseUri;
    }
    get exists(): boolean {
      return mockFiles.has(this.uri);
    }
    textSync(): string {
      const content = mockFiles.get(this.uri);
      if (content === undefined) throw new Error("ENOENT");
      return content;
    }
    writeSync(content: string): void {
      if (mockThrowOnWrite) throw new Error("ENOSPC");
      mockWriteCount += 1;
      mockFiles.set(this.uri, content);
    }
    moveSync(destination: MockFile, options?: { overwrite?: boolean }): void {
      if (mockThrowOnMove) throw new Error("EACCES");
      mockMoveCalls.push({ from: this.uri, to: destination.uri, options });
      if (!options?.overwrite && mockFiles.has(destination.uri)) {
        throw new Error("DestinationAlreadyExists");
      }
      const content = mockFiles.get(this.uri);
      if (content === undefined) throw new Error("ENOENT");
      mockFiles.set(destination.uri, content);
      mockFiles.delete(this.uri);
      this.uri = destination.uri;
    }
    delete(): void {
      if (mockThrowOnDelete) throw new Error("EACCES");
      mockFiles.delete(this.uri);
    }
  }

  return {
    Directory: MockDirectory,
    File: MockFile,
    Paths: {
      get document() {
        return { uri: "file:///documents" };
      },
    },
  };
});

const mockCheckpointDatabaseWal = jest.fn();
jest.mock("../../../src/db/client", () => ({
  checkpointDatabaseWal: (...args: unknown[]) => mockCheckpointDatabaseWal(...args),
}));

const mockRepo = {
  getBackupEnabled: jest.fn(() => true),
  setBackupEnabled: jest.fn(),
  isBackupNoticeSeen: jest.fn(() => false),
  markBackupNoticeSeen: jest.fn(),
  getLastSyncedAtMs: jest.fn<number | null, []>(() => null),
  setLastSyncedAtMs: jest.fn(),
  isWelcomeBackPending: jest.fn(() => false),
  setWelcomeBackPending: jest.fn(),
  isBackupReconciled: jest.fn(() => true),
  setBackupReconciled: jest.fn(),
  getProgressStateSignature: jest.fn(() => "sig_initial"),
  exportProgressSnapshot: jest.fn<ProgressBackupPayload, [number?]>(),
  restoreProgressSnapshot: jest.fn(() => ({
    showWelcomeBack: true,
    lastSyncedAtMs: 1700000000000,
  })),
  resetAllUserProgress: jest.fn(),
  getSnapshotSignature: jest.fn<string | null, []>(() => null),
  setSnapshotSignature: jest.fn(),
  getRestoreIssue: jest.fn<string | null, []>(() => null),
  setRestoreIssue: jest.fn(),
};

jest.mock("../../../src/core/db/repositories", () => ({
  get progressBackupRepository() {
    return mockRepo;
  },
}));

const TARGET_URI = "file:///documents/progress_backup/zayto-progress.json";

function makePayload(xpEarned: number, exportedAtMs = 1700000000000): ProgressBackupPayload {
  return {
    schemaVersion: PROGRESS_BACKUP_SCHEMA_VERSION,
    exportedAtMs,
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

describe("progressBackupService", () => {
  const originalPlatform = Platform.OS;

  beforeEach(() => {
    (Platform as { OS: string }).OS = "android";
    mockFiles.clear();
    mockDirs.clear();
    mockMoveCalls.length = 0;
    mockWriteCount = 0;
    mockThrowOnWrite = false;
    mockThrowOnDelete = false;
    jest.clearAllMocks();
    mockRepo.getBackupEnabled.mockReturnValue(true);
    mockRepo.getLastSyncedAtMs.mockReturnValue(null);
    mockRepo.isWelcomeBackPending.mockReturnValue(false);
    mockRepo.isBackupReconciled.mockReturnValue(true);
    mockRepo.getProgressStateSignature.mockReset().mockReturnValue("sig_initial");
    mockRepo.exportProgressSnapshot.mockReset().mockReturnValue(makePayload(0));
    mockRepo.getSnapshotSignature.mockReturnValue(null);
    mockRepo.getRestoreIssue.mockReturnValue(null);
    mockRepo.setRestoreIssue.mockImplementation((issue: string | null) => {
      mockRepo.getRestoreIssue.mockReturnValue(issue);
    });
    setBackupWriteStatusListener(null);
    resetProgressBackupRuntimeState();
  });

  afterEach(() => {
    (Platform as { OS: string }).OS = originalPlatform;
  });

  test("overwrites an existing snapshot safely on a second sync via moveSync({ overwrite: true })", () => {
    mockRepo.getProgressStateSignature
      .mockReturnValueOnce("sig_xp_20")
      .mockReturnValueOnce("sig_xp_50");
    mockRepo.exportProgressSnapshot
      .mockReturnValueOnce(makePayload(20, 1700000001000))
      .mockReturnValueOnce(makePayload(50, 1700000002000));

    markProgressBackupDirty();
    const firstTs = syncProgressBackupSnapshot({ checkpointMode: "PASSIVE", nowMs: 1700000001000 });
    expect(firstTs).toBe(1700000001000);

    markProgressBackupDirty();
    const secondTs = syncProgressBackupSnapshot({
      checkpointMode: "TRUNCATE",
      nowMs: 1700000002000,
    });
    expect(secondTs).toBe(1700000002000);
    expect(mockMoveCalls).toHaveLength(2);
    expect(mockMoveCalls[1].options).toEqual({ overwrite: true });
    expect(mockRepo.setLastSyncedAtMs).toHaveBeenLastCalledWith(1700000002000);
    expect(mockCheckpointDatabaseWal).toHaveBeenNthCalledWith(1, "PASSIVE");
    expect(mockCheckpointDatabaseWal).toHaveBeenNthCalledWith(2, "TRUNCATE");
  });

  test("keeps read-only sessions a true no-op on background when DB signature is unchanged", () => {
    const existing = makePayload(40, 1700000000000);
    mockFiles.set(TARGET_URI, serializeProgressBackup(existing));
    mockRepo.getLastSyncedAtMs.mockReturnValue(1700000000000);
    mockRepo.getProgressStateSignature.mockReturnValue("sig_xp_40");
    mockRepo.getSnapshotSignature.mockReturnValue("sig_xp_40");
    mockRepo.exportProgressSnapshot.mockReturnValue(makePayload(40, 1700009999999));

    const startup = reconcileBackupOnStartup(false, 1700005000000);
    expect(startup.restoredFromBackup).toBe(false);
    expect(mockWriteCount).toBe(0);

    const bgSync = syncProgressBackupSnapshot({
      checkpointMode: "TRUNCATE",
      nowMs: 1700009999999,
    });
    expect(bgSync).toBeNull();
    expect(mockWriteCount).toBe(0);
    expect(mockRepo.setLastSyncedAtMs).not.toHaveBeenCalled();
  });

  test("catches unflagged DB mutations via lightweight signature check on background", () => {
    const existing = makePayload(40, 1700000000000);
    mockFiles.set(TARGET_URI, serializeProgressBackup(existing));
    mockRepo.getProgressStateSignature
      .mockReturnValueOnce("sig_xp_40")
      .mockReturnValueOnce("sig_xp_65");
    mockRepo.getSnapshotSignature.mockReturnValue("sig_xp_40");
    mockRepo.exportProgressSnapshot.mockReturnValue(makePayload(65, 1700009999999));

    reconcileBackupOnStartup(false, 1700005000000);
    const bgSync = syncProgressBackupSnapshot({
      checkpointMode: "TRUNCATE",
      nowMs: 1700009999999,
    });
    expect(bgSync).toBe(1700009999999);
    expect(mockWriteCount).toBe(1);
    expect(mockRepo.setLastSyncedAtMs).toHaveBeenCalledWith(1700009999999);
  });

  test("never overwrites an existing non-empty backup on disk with empty DB progress", () => {
    const existing = makePayload(120, 1700000000000);
    const originalRaw = serializeProgressBackup(existing);
    mockFiles.set(TARGET_URI, originalRaw);
    mockRepo.exportProgressSnapshot.mockReturnValue(makePayload(0, 1700009999999));

    markProgressBackupDirty();
    const res = syncProgressBackupSnapshot({ checkpointMode: "TRUNCATE", force: true });

    expect(res).toBeNull();
    expect(mockWriteCount).toBe(0);
    expect(mockFiles.get(TARGET_URI)).toBe(originalRaw);
  });

  test("does not crash startup when backup snapshot JSON on disk is corrupt", () => {
    mockFiles.set(TARGET_URI, "{corrupted-json");
    mockRepo.exportProgressSnapshot.mockReturnValue(makePayload(0, 1700000000000));

    const result = reconcileBackupOnStartup(true, 1700000000000);
    expect(result.restoredFromBackup).toBe(false);
    expect(mockRepo.restoreProgressSnapshot).not.toHaveBeenCalled();
  });

  test("disabling backup deletes the snapshot, marks notice seen, and clears timestamp", () => {
    mockFiles.set(TARGET_URI, serializeProgressBackup(makePayload(40)));

    const res = setCloudBackupEnabled(false);

    expect(res).toEqual({ enabled: false, lastSyncedAtMs: null });
    expect(mockRepo.setBackupEnabled).toHaveBeenCalledWith(false);
    expect(mockRepo.markBackupNoticeSeen).toHaveBeenCalled();
    expect(mockRepo.setLastSyncedAtMs).toHaveBeenCalledWith(null);
    expect(mockFiles.has(TARGET_URI)).toBe(false);
  });

  test("resetProgressAndDeleteBackup wipes DB and removes snapshot file", () => {
    mockFiles.set(TARGET_URI, serializeProgressBackup(makePayload(40)));

    resetProgressAndDeleteBackup();

    expect(mockRepo.resetAllUserProgress).toHaveBeenCalled();
    expect(mockFiles.has(TARGET_URI)).toBe(false);
  });

  test("restores valid backup snapshot on fresh install startup", () => {
    const payload = makePayload(140, 1700000005000);
    mockFiles.set(TARGET_URI, serializeProgressBackup(payload));
    mockRepo.isBackupReconciled.mockReturnValue(false);
    mockRepo.restoreProgressSnapshot.mockReturnValueOnce({
      showWelcomeBack: true,
      lastSyncedAtMs: 1700000005000,
    });

    const result = reconcileBackupOnStartup(true, 1700000010000);

    expect(result).toEqual({
      restoredFromBackup: true,
      showWelcomeBack: true,
      backupEnabled: true,
      lastSyncedAtMs: 1700000005000,
    });
    expect(mockRepo.restoreProgressSnapshot).toHaveBeenCalledTimes(1);
  });

  test("exports initial backup on startup for existing users upgrading without a snapshot on disk", () => {
    mockRepo.exportProgressSnapshot.mockReturnValueOnce(makePayload(85, 1700000020000));
    mockRepo.setLastSyncedAtMs.mockImplementationOnce((timestampMs: number) => {
      mockRepo.getLastSyncedAtMs.mockReturnValue(timestampMs);
    });

    const result = reconcileBackupOnStartup(false, 1700000020000);

    expect(result.restoredFromBackup).toBe(false);
    expect(result.lastSyncedAtMs).toBe(1700000020000);
    expect(mockWriteCount).toBe(1);
    expect(mockFiles.has(TARGET_URI)).toBe(true);
  });

  test("deletes stale backup snapshot on startup when backup is disabled", () => {
    mockFiles.set(TARGET_URI, serializeProgressBackup(makePayload(50)));
    mockRepo.getBackupEnabled.mockReturnValue(false);

    const result = reconcileBackupOnStartup(false, 1700000030000);

    expect(result.backupEnabled).toBe(false);
    expect(mockFiles.has(TARGET_URI)).toBe(false);
  });

  test("re-enabling backup exports snapshot immediately and returns synced timestamp", () => {
    mockRepo.exportProgressSnapshot.mockReturnValueOnce(makePayload(60, 1700000040000));

    const res = setCloudBackupEnabled(true, 1700000040000);

    expect(res).toEqual({ enabled: true, lastSyncedAtMs: 1700000040000 });
    expect(mockRepo.setBackupEnabled).toHaveBeenCalledWith(true);
    expect(mockWriteCount).toBe(1);
  });

  test("keeps dirty state and retries after a write failure", () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    mockRepo.exportProgressSnapshot.mockReturnValue(makePayload(30, 1700000050000));
    mockThrowOnWrite = true;

    markProgressBackupDirty();
    expect(syncProgressBackupSnapshot({ nowMs: 1700000050000 })).toBeNull();

    mockThrowOnWrite = false;
    expect(syncProgressBackupSnapshot({ nowMs: 1700000051000 })).toBe(1700000051000);
    expect(mockWriteCount).toBe(1);
    jest.restoreAllMocks();
  });

  test("short-circuits startup reconcile and sync on web", () => {
    (Platform as { OS: string }).OS = "web";

    const startup = reconcileBackupOnStartup(true, 1700000060000);
    expect(startup).toEqual({
      restoredFromBackup: false,
      showWelcomeBack: false,
      backupEnabled: false,
      lastSyncedAtMs: null,
    });
    expect(syncProgressBackupSnapshot({ force: true })).toBeNull();
    expect(setCloudBackupEnabled(true)).toEqual({ enabled: false, lastSyncedAtMs: null });
    expect(mockWriteCount).toBe(0);
  });

  test("resetProgressAndDeleteBackup still resets DB even if deleting the snapshot file fails", () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    mockFiles.set(TARGET_URI, serializeProgressBackup(makePayload(40)));
    mockThrowOnDelete = true;

    resetProgressAndDeleteBackup();

    expect(mockRepo.resetAllUserProgress).toHaveBeenCalledTimes(1);
    jest.restoreAllMocks();
  });

  test("rewrites a stale snapshot on warm start when the app was killed before syncing", () => {
    mockFiles.set(TARGET_URI, serializeProgressBackup(makePayload(40)));
    mockRepo.getSnapshotSignature.mockReturnValue("sig_xp_40");
    mockRepo.getProgressStateSignature.mockReturnValue("sig_xp_65");
    mockRepo.exportProgressSnapshot.mockReturnValue(makePayload(65, 1700000070000));

    reconcileBackupOnStartup(false, 1700000070000);

    expect(JSON.parse(mockFiles.get(TARGET_URI) ?? "{}").dailyActivity[0].xpEarned).toBe(65);
    expect(mockRepo.setSnapshotSignature).toHaveBeenCalledWith("sig_xp_65");
  });

  test("does not write a snapshot for a fresh install that only finished onboarding", () => {
    const onboardingOnly = makePayload(0);
    onboardingOnly.appMeta = [{ key: "onboarding_prefs", value: '{"completed":true}' }];
    mockRepo.exportProgressSnapshot.mockReturnValue(onboardingOnly);

    setCloudBackupEnabled(true, 1700000070000);

    expect(mockWriteCount).toBe(0);
  });

  test("keeps every unreadable snapshot under its own name after repeated failures", () => {
    mockRepo.exportProgressSnapshot.mockReturnValue(makePayload(0));
    mockFiles.set(TARGET_URI, "{first");
    reconcileBackupOnStartup(true, 1000);
    mockFiles.set(TARGET_URI, "{second");
    reconcileBackupOnStartup(true, 2000);

    expect(mockFiles.get("file:///documents/backup_local/unreadable-1000.json")).toBe("{first");
    expect(mockFiles.get("file:///documents/backup_local/unreadable-2000.json")).toBe("{second");
    expect(mockRepo.getRestoreIssue()).toBe("corrupt");
  });

  describe("snapshot from a newer app version", () => {
    const newerRaw = JSON.stringify({
      ...makePayload(500),
      schemaVersion: PROGRESS_BACKUP_SCHEMA_VERSION + 1,
    });

    test("stays untouched while automatic writes are paused", () => {
      mockFiles.set(TARGET_URI, newerRaw);
      reconcileBackupOnStartup(true, 1000);
      expect(mockRepo.getRestoreIssue()).toBe("newer_version");

      mockRepo.exportProgressSnapshot.mockReturnValue(makePayload(20));
      markProgressBackupDirty();
      expect(syncProgressBackupSnapshot({ force: true })).toBeNull();
      reconcileBackupOnStartup(false, 2000);
      expect(mockFiles.get(TARGET_URI)).toBe(newerRaw);
    });

    test("is offered, not applied, after an update when there is local progress", () => {
      const readable = serializeProgressBackup(makePayload(500));
      mockFiles.set(TARGET_URI, readable);
      mockRepo.setRestoreIssue("newer_version");
      mockRepo.exportProgressSnapshot.mockReturnValue(makePayload(20));

      reconcileBackupOnStartup(false, 1000);

      expect(mockRepo.getRestoreIssue()).toBe("restore_available");
      expect(mockRepo.restoreProgressSnapshot).not.toHaveBeenCalled();
      expect(mockFiles.get(TARGET_URI)).toBe(readable);

      dismissRestoreIssue(3000);
      expect(mockRepo.getRestoreIssue()).toBeNull();
      expect(mockFiles.get(TARGET_URI)).not.toBe(readable);
      expect(mockFiles.get("file:///documents/backup_local/unreadable-3000.json")).toBe(readable);
    });

    test("is never lost when it cannot be moved aside", () => {
      jest.spyOn(console, "warn").mockImplementation(() => {});
      mockFiles.set(TARGET_URI, newerRaw);
      mockRepo.setRestoreIssue("newer_version");
      mockRepo.exportProgressSnapshot.mockReturnValue(makePayload(20));
      mockThrowOnMove = true;
      try {
        expect(() => dismissRestoreIssue(3000)).toThrow();
        expect(() => setCloudBackupEnabled(false, 3000)).toThrow();
      } finally {
        mockThrowOnMove = false;
      }
      expect(mockRepo.getRestoreIssue()).toBe("newer_version");
      expect(mockFiles.get(TARGET_URI)).toBe(newerRaw);
    });

    test("is kept locally when automatic copies are turned off", () => {
      mockFiles.set(TARGET_URI, newerRaw);
      mockRepo.setRestoreIssue("newer_version");

      setCloudBackupEnabled(false, 3000);

      expect(mockFiles.has(TARGET_URI)).toBe(false);
      expect(mockFiles.get("file:///documents/backup_local/unreadable-3000.json")).toBe(newerRaw);
    });

    test("is restored after an update when there is no local progress", () => {
      mockFiles.set(TARGET_URI, serializeProgressBackup(makePayload(500)));
      mockRepo.setRestoreIssue("newer_version");

      expect(reconcileBackupOnStartup(false, 1000).restoredFromBackup).toBe(true);
    });
  });

  test("reports failed and recovered snapshot writes to the listener", () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const listener = jest.fn();
    setBackupWriteStatusListener(listener);
    mockRepo.exportProgressSnapshot.mockReturnValue(makePayload(30));

    mockThrowOnWrite = true;
    syncProgressBackupSnapshot({ force: true });
    expect(listener).toHaveBeenLastCalledWith(true);

    mockThrowOnWrite = false;
    syncProgressBackupSnapshot({ force: true });
    expect(listener).toHaveBeenLastCalledWith(false);
    jest.restoreAllMocks();
  });

  test("hands each pass to follow-up work, and nothing when automatic copies are off", () => {
    const listener = jest.fn();
    setAfterSyncListener(listener);
    try {
      const payload = makePayload(30);
      mockRepo.exportProgressSnapshot.mockReturnValue(payload);
      const signature = mockRepo.getProgressStateSignature();
      syncProgressBackupSnapshot({ force: true });
      expect(listener).toHaveBeenLastCalledWith({
        signature,
        payload,
        json: serializeProgressBackup(payload),
      });

      mockRepo.getBackupEnabled.mockReturnValueOnce(false);
      syncProgressBackupSnapshot({ force: true });
      expect(listener).toHaveBeenLastCalledWith(null);
    } finally {
      setAfterSyncListener(null);
    }
  });
});
