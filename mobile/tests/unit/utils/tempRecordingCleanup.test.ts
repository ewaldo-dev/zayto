import { Platform } from "react-native";

import { Directory, File } from "expo-file-system";
import {
  deleteTempRecordingFile,
  purgeOrphanedTempRecordings,
} from "../../../src/core/utils/tempRecordingCleanup";

const mockExistingPaths = new Set<string>();
const mockDeletedUris: string[] = [];
const mockListCalls: string[] = [];
let mockDirEntries: Record<string, unknown[]> = {};
let mockCacheUri = "file:///cache";
let mockThrowOnDelete = false;
let mockThrowOnList = false;

jest.mock("expo-file-system", () => {
  class MockFile {
    public uri: string;
    public name: string;

    constructor(base: { uri?: string } | string, name?: string) {
      const baseUri = typeof base === "string" ? base : (base?.uri ?? mockCacheUri);
      this.uri = name ? `${baseUri}/${name}` : baseUri;
      const parts = this.uri.split("/");
      this.name = name ?? parts[parts.length - 1] ?? "";
    }

    get exists(): boolean {
      return mockExistingPaths.has(this.uri);
    }

    delete(): void {
      if (mockThrowOnDelete) {
        throw new Error("EACCES: permission denied");
      }
      mockDeletedUris.push(this.uri);
      mockExistingPaths.delete(this.uri);
    }
  }

  class MockDirectory {
    public uri: string;

    constructor(base: { uri?: string } | string, name?: string) {
      const baseUri = typeof base === "string" ? base : (base?.uri ?? mockCacheUri);
      this.uri = name ? `${baseUri}/${name}` : baseUri;
    }

    get exists(): boolean {
      return mockExistingPaths.has(this.uri);
    }

    list(): unknown[] {
      mockListCalls.push(this.uri);
      if (mockThrowOnList) {
        throw new Error("EIO: read error");
      }
      return mockDirEntries[this.uri] ?? [];
    }
  }

  return {
    File: MockFile,
    Directory: MockDirectory,
    Paths: {
      get cache() {
        return { uri: mockCacheUri };
      },
    },
  };
});

describe("tempRecordingCleanup", () => {
  const originalPlatformOs = Platform.OS;

  beforeEach(() => {
    (Platform as { OS: string }).OS = "android";
    mockCacheUri = "file:///cache";
    mockExistingPaths.clear();
    mockDeletedUris.length = 0;
    mockListCalls.length = 0;
    mockDirEntries = {};
    mockThrowOnDelete = false;
    mockThrowOnList = false;
  });

  afterEach(() => {
    (Platform as { OS: string }).OS = originalPlatformOs;
  });

  describe("deleteTempRecordingFile", () => {
    test("deletes existing temp recordings inside Audio and ExpoAudio cache dirs", () => {
      const androidUri = "file:///cache/Audio/recording-abc-123.m4a";
      const iosUri = "file:///cache/ExpoAudio/recording-xyz-456.m4a";
      mockExistingPaths.add(androidUri);
      mockExistingPaths.add(iosUri);

      deleteTempRecordingFile(androidUri);
      deleteTempRecordingFile(iosUri);

      expect(mockDeletedUris).toEqual([androidUri, iosUri]);
      expect(mockExistingPaths.has(androidUri)).toBe(false);
      expect(mockExistingPaths.has(iosUri)).toBe(false);
    });

    test("normalizes iOS /private/var/ URIs against /var/ cache root and preserves original URI", () => {
      (Platform as { OS: string }).OS = "ios";
      mockCacheUri = "file:///var/mobile/Containers/Data/Application/123/Library/Caches";
      const privateUri =
        "file:///private/var/mobile/Containers/Data/Application/123/Library/Caches/ExpoAudio/recording-ios.m4a";
      mockExistingPaths.add(privateUri);

      deleteTempRecordingFile(privateUri);

      expect(mockDeletedUris).toEqual([privateUri]);
      expect(mockExistingPaths.has(privateUri)).toBe(false);
    });

    test("prefixes bare local paths with file:// when inside allowed cache root", () => {
      const rawPath = "/cache/Audio/recording-bare.m4a";
      const fileUri = `file://${rawPath}`;
      mockExistingPaths.add(fileUri);

      deleteTempRecordingFile(rawPath);

      expect(mockDeletedUris).toEqual([fileUri]);
    });

    test("refuses to delete files outside Audio/ExpoAudio cache dirs", () => {
      const disallowedUris = [
        "file:///cache/surayt_audio_cache/word_123.mp3",
        "file:///documents/feedback/shot.jpg",
        "file:///tmp/other.m4a",
        "file:///cache/Audio/../surayt_audio_cache/recording-evil.m4a",
        "file:///cache/Audio/nested/recording-deep.m4a",
        "file:///cache/Audio/keep.txt",
        "file:///cache/Audio/recording-%E0%A4%A.m4a",
        "https://textbook.surayt.com/Audio/recording-1.m4a",
        "content://media/external/audio/recording-1.m4a",
      ];
      for (const uri of disallowedUris) {
        mockExistingPaths.add(uri);
        deleteTempRecordingFile(uri);
      }

      expect(mockDeletedUris).toEqual([]);
    });

    test("no-ops on web, empty values, missing files, and swallows delete errors", () => {
      const validUri = "file:///cache/Audio/recording-1.m4a";
      deleteTempRecordingFile(null);
      deleteTempRecordingFile(undefined);
      deleteTempRecordingFile("   ");
      deleteTempRecordingFile(validUri); // does not exist

      mockExistingPaths.add(validUri);
      (Platform as { OS: string }).OS = "web";
      deleteTempRecordingFile(validUri);
      expect(mockDeletedUris).toEqual([]);

      (Platform as { OS: string }).OS = "android";
      mockThrowOnDelete = true;
      expect(() => deleteTempRecordingFile(validUri)).not.toThrow();
    });
  });

  describe("purgeOrphanedTempRecordings", () => {
    test("deletes matching recording files from Audio and ExpoAudio while ignoring subdirs and other files", () => {
      const audioDirUri = "file:///cache/Audio";
      const expoAudioDirUri = "file:///cache/ExpoAudio";
      mockExistingPaths.add(audioDirUri);
      mockExistingPaths.add(expoAudioDirUri);

      const androidRec = new File(audioDirUri, "recording-a.m4a");
      const androidKeep = new File(audioDirUri, "keep.txt");
      const androidSubdir = new Directory(audioDirUri, "recording-subdir.m4a");
      const iosRec = new File(expoAudioDirUri, "custom-clip.m4a");
      const iosPrefix = new File(expoAudioDirUri, "recording-b.caf");

      mockExistingPaths.add(androidRec.uri);
      mockExistingPaths.add(androidKeep.uri);
      mockExistingPaths.add(androidSubdir.uri);
      mockExistingPaths.add(iosRec.uri);
      mockExistingPaths.add(iosPrefix.uri);

      mockDirEntries[audioDirUri] = [androidRec, androidKeep, androidSubdir];
      mockDirEntries[expoAudioDirUri] = [iosRec, iosPrefix];

      purgeOrphanedTempRecordings();

      expect(mockDeletedUris).toEqual([androidRec.uri, iosRec.uri, iosPrefix.uri]);
      expect(mockExistingPaths.has(androidKeep.uri)).toBe(true);
      expect(mockExistingPaths.has(androidSubdir.uri)).toBe(true);
    });

    test("skips missing directories without calling list()", () => {
      const audioDirUri = "file:///cache/Audio";
      mockExistingPaths.add(audioDirUri);
      mockDirEntries[audioDirUri] = [];

      purgeOrphanedTempRecordings();

      expect(mockListCalls).toEqual([audioDirUri]);
    });

    test("swallows directory list errors and no-ops on web", () => {
      const audioDirUri = "file:///cache/Audio";
      mockExistingPaths.add(audioDirUri);
      mockThrowOnList = true;

      expect(() => purgeOrphanedTempRecordings()).not.toThrow();

      mockListCalls.length = 0;
      (Platform as { OS: string }).OS = "web";
      purgeOrphanedTempRecordings();
      expect(mockListCalls).toEqual([]);
    });
  });
});
