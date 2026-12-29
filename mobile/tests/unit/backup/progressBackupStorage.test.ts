import { Platform } from "react-native";
import {
  backupSnapshotFileExists,
  deleteBackupSnapshotFile,
  readBackupSnapshotFile,
  writeBackupSnapshotFile,
} from "../../../src/core/backup/progressBackupStorage";

const mockFiles = new Map<string, string>();
const mockDirs = new Set<string>();
let mockThrowOnMove = false;
let mockThrowOnDelete = false;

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
      mockFiles.set(this.uri, content);
    }
    moveSync(destination: MockFile, options?: { overwrite?: boolean }): void {
      if (mockThrowOnMove) throw new Error("ENOSPC");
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

const MAIN_URI = "file:///documents/progress_backup/zayto-progress.json";
const TMP_URI = "file:///documents/progress_backup/zayto-progress.json.tmp";

describe("progressBackupStorage", () => {
  const originalPlatform = Platform.OS;

  beforeEach(() => {
    (Platform as { OS: string }).OS = "android";
    mockFiles.clear();
    mockDirs.clear();
    mockThrowOnMove = false;
    mockThrowOnDelete = false;
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    (Platform as { OS: string }).OS = originalPlatform;
    jest.restoreAllMocks();
  });

  test("short-circuits all filesystem operations safely on web", () => {
    (Platform as { OS: string }).OS = "web";
    mockFiles.set(MAIN_URI, '{"schemaVersion":1}');

    expect(backupSnapshotFileExists()).toBe(false);
    expect(readBackupSnapshotFile()).toBeNull();
    expect(writeBackupSnapshotFile('{"schemaVersion":1}')).toBe(false);
    expect(deleteBackupSnapshotFile()).toBe(true);
    expect(mockFiles.has(MAIN_URI)).toBe(true);
  });

  test("cleans up leftover .tmp file when atomic moveSync fails", () => {
    mockThrowOnMove = true;

    const ok = writeBackupSnapshotFile('{"schemaVersion":1}');

    expect(ok).toBe(false);
    expect(mockFiles.has(TMP_URI)).toBe(false);
    expect(mockFiles.has(MAIN_URI)).toBe(false);
  });

  test("recovers and promotes a leftover .tmp snapshot when main file is missing", () => {
    mockFiles.set(TMP_URI, '{"recovered":true}');

    expect(backupSnapshotFileExists()).toBe(true);
    expect(readBackupSnapshotFile()).toBe('{"recovered":true}');
    expect(mockFiles.get(MAIN_URI)).toBe('{"recovered":true}');
    expect(mockFiles.has(TMP_URI)).toBe(false);
  });

  test("deleteBackupSnapshotFile returns true when both files are removed and false on I/O error", () => {
    mockFiles.set(MAIN_URI, "main");
    mockFiles.set(TMP_URI, "tmp");

    expect(deleteBackupSnapshotFile()).toBe(true);
    expect(mockFiles.size).toBe(0);

    mockFiles.set(MAIN_URI, "locked");
    mockThrowOnDelete = true;
    expect(deleteBackupSnapshotFile()).toBe(false);
  });
});
