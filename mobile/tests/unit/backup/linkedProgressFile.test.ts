import { Platform } from "react-native";
import type {
  LinkedProgressFile,
  ProgressBackupPayload,
} from "../../../src/core/backup/progressBackupModel";
import {
  linkProgressFile,
  NO_ACCESS_RETRY_MS,
  releaseUnlinkedFile,
  setLinkedFileListener,
  syncLinkedProgressFile,
  unlinkProgressFile,
} from "../../../src/core/backup/linkedProgressFile";

const mockCreate = jest.fn();
const mockWrite = jest.fn();
const mockRelease = jest.fn();
jest.mock("../../../src/core/backup/zaytoFilesModule", () => ({
  createLinkedDocument: (...args: unknown[]) => mockCreate(...args),
  writeLinkedDocument: (...args: unknown[]) => mockWrite(...args),
  releaseLinkedDocument: (...args: unknown[]) => mockRelease(...args),
}));

let mockStoredLink: LinkedProgressFile | null = null;
let mockSignature = "sig-1";
let mockXp = 40;
const mockReads = jest.fn();
jest.mock("../../../src/core/db/repositories", () => ({
  progressBackupRepository: {
    getLinkedProgressFile: () => mockStoredLink,
    setLinkedProgressFile: (link: LinkedProgressFile | null) => {
      mockStoredLink = link;
    },
    getProgressStateSignature: () => {
      mockReads("signature");
      return mockSignature;
    },
    exportProgressSnapshot: (nowMs: number) => ({
      schemaVersion: 1,
      exportedAtMs: nowMs,
      srsCards: [],
      srsReviewLogs: [],
      dailyActivity: [{ dateIso: "2026-12-29", xpEarned: mockXp }],
      examResults: [],
      studyMilestones: [],
      speakingProgress: [],
      appMeta: [],
    }),
  },
}));

const LINK: LinkedProgressFile = {
  uri: "content://drive/1",
  name: "zayto.json",
  signature: "sig-1",
  writtenAtMs: 1,
  error: null,
};

describe("linkedProgressFile", () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    (Platform as { OS: string }).OS = "android";
    mockStoredLink = { ...LINK };
    mockSignature = "sig-2";
    mockXp = 40;
    mockWrite.mockResolvedValue("saved");
  });

  afterEach(() => {
    (Platform as { OS: string }).OS = originalOs;
    setLinkedFileListener(null);
  });

  test("remembers the chosen file after a verified first write", async () => {
    mockStoredLink = null;
    mockCreate.mockResolvedValue({ status: "saved", uri: "content://new", name: "a.json" });
    expect(await linkProgressFile(1000)).toBe("linked");
    expect(mockStoredLink).toEqual({
      uri: "content://new",
      name: "a.json",
      signature: "sig-2",
      writtenAtMs: 1000,
      error: null,
    });
  });

  test("stays linked when access to the previous file cannot be given up", async () => {
    mockCreate.mockResolvedValue({ status: "saved", uri: "content://new", name: "a.json" });
    mockRelease.mockRejectedValueOnce(new Error("provider gone"));
    expect(await linkProgressFile(1000)).toBe("linked");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(mockRelease).toHaveBeenCalledWith(LINK.uri);
    expect(mockStoredLink?.uri).toBe("content://new");
  });

  test("gives up access only after a running write, and never for a file linked again", async () => {
    let finishWrite: (result: string) => void = () => undefined;
    mockWrite.mockReturnValueOnce(new Promise((resolve) => (finishWrite = resolve)));
    const sync = syncLinkedProgressFile();
    mockStoredLink = null;
    const release = releaseUnlinkedFile(LINK.uri);
    await Promise.resolve();
    expect(mockRelease).not.toHaveBeenCalled();
    finishWrite("saved");
    await Promise.all([sync, release]);
    expect(mockRelease).toHaveBeenCalledWith(LINK.uri);
    expect(mockStoredLink).toBeNull();

    mockRelease.mockClear();
    mockStoredLink = { ...LINK };
    await releaseUnlinkedFile(LINK.uri);
    expect(mockRelease).not.toHaveBeenCalled();
  });

  test.each(["cancelled", "not_supported", "failed"])(
    "keeps the old link on %s",
    async (status) => {
      mockCreate.mockResolvedValue({ status });
      expect(await linkProgressFile()).toBe(status);
      expect(mockStoredLink).toEqual(LINK);
    }
  );

  test("writes only when progress changed", async () => {
    await syncLinkedProgressFile();
    await syncLinkedProgressFile();
    expect(mockWrite).toHaveBeenCalledTimes(1);
    expect(mockStoredLink?.signature).toBe("sig-2");
  });

  test("never replaces the file with an empty database", async () => {
    mockXp = 0;
    await syncLinkedProgressFile();
    expect(mockWrite).not.toHaveBeenCalled();
  });

  test("reports lost access, keeps the last good time, and retries later", async () => {
    const listener = jest.fn();
    setLinkedFileListener(listener);
    mockWrite.mockResolvedValueOnce("no_access");
    await syncLinkedProgressFile();
    expect(listener).toHaveBeenLastCalledWith({ ...LINK, signature: null, error: "no_access" });

    await syncLinkedProgressFile();
    expect(mockStoredLink).toMatchObject({ signature: "sig-2", error: null });
  });

  test("reuses what the automatic copy just computed", async () => {
    await syncLinkedProgressFile({ signature: "sig-2", payload: null, json: null });
    expect(mockReads).not.toHaveBeenCalled();
    expect(mockStoredLink?.signature).toBe("sig-2");
  });

  test("writes the text the automatic copy already made", async () => {
    const payload = { dailyActivity: [{ xpEarned: 40 }] } as unknown as ProgressBackupPayload;
    await syncLinkedProgressFile({ signature: "sig-2", payload, json: "ready-made" });
    expect(mockWrite).toHaveBeenCalledWith(LINK.uri, "ready-made");
  });

  test("save points pause after lost access until a retry, a new file, or 15 minutes", async () => {
    const now = jest.spyOn(Date, "now").mockReturnValue(1_000_000);
    try {
      mockWrite.mockResolvedValue("no_access");
      await syncLinkedProgressFile(null);
      await syncLinkedProgressFile(null);
      expect(mockWrite).toHaveBeenCalledTimes(1);
      expect(mockStoredLink?.error).toBe("no_access");

      await syncLinkedProgressFile();
      expect(mockWrite).toHaveBeenCalledTimes(2);

      now.mockReturnValue(1_000_000 + NO_ACCESS_RETRY_MS);
      await syncLinkedProgressFile(null);
      expect(mockWrite).toHaveBeenCalledTimes(3);

      mockCreate.mockResolvedValue({ status: "saved", uri: "content://new", name: "a.json" });
      expect(await linkProgressFile()).toBe("linked");
      mockSignature = "sig-3";
      mockWrite.mockResolvedValue("saved");
      await syncLinkedProgressFile(null);
      expect(mockWrite).toHaveBeenLastCalledWith("content://new", expect.any(String));
      expect(mockStoredLink).toMatchObject({ signature: "sig-3", error: null });
    } finally {
      now.mockRestore();
    }
  });

  test("recovers after a write that timed out", async () => {
    mockWrite.mockResolvedValueOnce("failed");
    await syncLinkedProgressFile();
    expect(mockStoredLink).toMatchObject({ error: "failed", writtenAtMs: 1 });
    await syncLinkedProgressFile();
    expect(mockStoredLink).toMatchObject({ signature: "sig-2", error: null });
  });

  test("picks up progress made while a write is running", async () => {
    mockWrite.mockImplementationOnce(async () => {
      mockSignature = "sig-3";
      void syncLinkedProgressFile({ signature: "outdated", payload: null, json: null });
      return "saved";
    });
    await syncLinkedProgressFile({ signature: "sig-2", payload: null, json: null });
    expect(mockWrite).toHaveBeenCalledTimes(2);
    expect(mockStoredLink?.signature).toBe("sig-3");
  });

  test("does not restore a link that was turned off during a write", async () => {
    mockWrite.mockImplementationOnce(async () => {
      await unlinkProgressFile();
      return "saved";
    });
    await syncLinkedProgressFile();
    expect(mockStoredLink).toBeNull();
    expect(mockRelease).toHaveBeenCalledWith(LINK.uri);
  });
});
