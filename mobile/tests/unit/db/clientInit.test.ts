const mockOpenDatabaseSync = jest.fn();
const mockImportDatabaseFromAssetAsync = jest.fn();
const mockDeleteDatabaseSync = jest.fn();
const mockDrizzle = jest.fn((..._args: unknown[]) => ({ mockedDrizzle: true }));
const mockEnsureLegacyCefrColumnsRemoved = jest.fn();
const mockEnsureExamLevelColumns = jest.fn();
const mockEnsureRuntimeTables = jest.fn();
const mockEnsureSentenceSchema = jest.fn();
const mockEnsureSchemaV2 = jest.fn();
const mockBackfillSrsMeaningQualified = jest.fn();
const mockReadSeedContentTables = jest.fn();
const mockUpsertBundledContent = jest.fn();
const mockPrepareSrsStorage = jest.fn();
const mockMoveSync = jest.fn();
let mockExistingFiles = new Set<string>();

jest.mock("expo-sqlite", () => ({
  openDatabaseSync: (...args: unknown[]) => mockOpenDatabaseSync(...args),
  importDatabaseFromAssetAsync: (...args: unknown[]) => mockImportDatabaseFromAssetAsync(...args),
  deleteDatabaseSync: (...args: unknown[]) => mockDeleteDatabaseSync(...args),
  defaultDatabaseDirectory: "/data/SQLite",
}));

jest.mock("expo-file-system", () => ({
  File: class {
    name: string;
    constructor(_directory: string, name: string) {
      this.name = name;
    }
    get exists() {
      return mockExistingFiles.has(this.name);
    }
    moveSync(target: { name: string }) {
      mockMoveSync(this.name, target.name);
      mockExistingFiles.delete(this.name);
      mockExistingFiles.add(target.name);
    }
  },
}));

jest.mock("drizzle-orm/expo-sqlite", () => ({
  drizzle: (...args: unknown[]) => mockDrizzle(...args),
}));

jest.mock("../../../src/db/clientSchemaBootstrap", () => ({
  backfillSrsMeaningQualified: (...args: unknown[]) => mockBackfillSrsMeaningQualified(...args),
  ensureExamLevelColumns: (...args: unknown[]) => mockEnsureExamLevelColumns(...args),
  ensureLegacyCefrColumnsRemoved: (...args: unknown[]) =>
    mockEnsureLegacyCefrColumnsRemoved(...args),
  ensureRuntimeTables: (...args: unknown[]) => mockEnsureRuntimeTables(...args),
  ensureSchemaV2: (...args: unknown[]) => mockEnsureSchemaV2(...args),
  ensureSentenceSchema: (...args: unknown[]) => mockEnsureSentenceSchema(...args),
}));

jest.mock("../../../src/db/clientContentSync", () => ({
  readSeedContentTables: (...args: unknown[]) => mockReadSeedContentTables(...args),
  upsertBundledContent: (...args: unknown[]) => mockUpsertBundledContent(...args),
}));

jest.mock("../../../src/db/srsSchemaBootstrap", () => ({
  prepareSrsStorage: (...args: unknown[]) => mockPrepareSrsStorage(...args),
}));

interface FakeHandle {
  getFirstSync: jest.Mock;
  closeSync: jest.Mock;
  execSync: jest.Mock;
  getAllSync: jest.Mock;
  runSync: jest.Mock;
}

function makeHandle(overrides: Partial<FakeHandle> = {}): FakeHandle {
  return {
    getFirstSync: jest.fn(),
    closeSync: jest.fn(),
    execSync: jest.fn(),
    getAllSync: jest.fn(() => []),
    runSync: jest.fn(),
    ...overrides,
  };
}

function loadClient() {
  jest.resetModules();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("../../../src/db/client") as typeof import("../../../src/db/client");
}

beforeEach(() => {
  jest.clearAllMocks();
  mockImportDatabaseFromAssetAsync.mockResolvedValue(undefined);
  mockDrizzle.mockReturnValue({ mockedDrizzle: true });
  mockExistingFiles = new Set(["surayt.db", "surayt.db-wal", "surayt.db-shm"]);
});

describe("initializeDatabase native handle lifecycle", () => {
  test("fresh install probes, closes the probe handle, imports the asset, and reopens once", async () => {
    const probe = makeHandle({
      getFirstSync: jest.fn(() => ({ count: 0 })),
    });
    const fresh = makeHandle();
    mockOpenDatabaseSync.mockReturnValueOnce(probe).mockReturnValueOnce(fresh);

    const { initializeDatabase } = loadClient();
    const result = await initializeDatabase();

    expect(result).toEqual({ mockedDrizzle: true });
    expect(mockOpenDatabaseSync).toHaveBeenCalledTimes(2);
    expect(probe.closeSync).toHaveBeenCalledTimes(1);
    expect(fresh.closeSync).not.toHaveBeenCalled();
    expect(mockImportDatabaseFromAssetAsync).toHaveBeenCalledWith(
      "surayt.db",
      expect.objectContaining({ forceOverwrite: true })
    );
    expect(mockEnsureLegacyCefrColumnsRemoved).not.toHaveBeenCalled();
    expect(mockEnsureRuntimeTables).toHaveBeenCalledWith(fresh);
    expect(mockPrepareSrsStorage).toHaveBeenCalledWith(fresh);
    expect(mockDrizzle).toHaveBeenCalledWith(fresh, expect.any(Object));
  });

  test("warm start at the current content version reuses one local handle without closing it", async () => {
    const { BUNDLED_CONTENT_VERSION, initializeDatabase } = loadClient();
    const local = makeHandle({
      getFirstSync: jest.fn((query: string) => {
        if (query.includes("sqlite_master")) return { count: 1 };
        if (query.includes("content_version")) return { value: String(BUNDLED_CONTENT_VERSION) };
        return null;
      }),
    });
    mockOpenDatabaseSync.mockReturnValueOnce(local);

    const result = await initializeDatabase();

    expect(result).toEqual({ mockedDrizzle: true });
    expect(mockOpenDatabaseSync).toHaveBeenCalledTimes(1);
    expect(mockImportDatabaseFromAssetAsync).not.toHaveBeenCalled();
    expect(mockEnsureLegacyCefrColumnsRemoved).toHaveBeenCalledWith(local);
    expect(mockEnsureRuntimeTables).toHaveBeenCalledWith(local);
    expect(mockPrepareSrsStorage).toHaveBeenCalledWith(local);
    expect(local.closeSync).not.toHaveBeenCalled();
    expect(mockDrizzle).toHaveBeenCalledWith(local, expect.any(Object));
  });

  test("content upgrade migrates and upserts on the shared local handle while closing only the seed handle", async () => {
    const { BUNDLED_CONTENT_VERSION, initializeDatabase } = loadClient();
    const local = makeHandle({
      getFirstSync: jest.fn((query: string) => {
        if (query.includes("sqlite_master")) return { count: 1 };
        if (query.includes("content_version"))
          return { value: String(BUNDLED_CONTENT_VERSION - 1) };
        return null;
      }),
    });
    const seed = makeHandle({
      getFirstSync: jest.fn(() => ({ value: String(BUNDLED_CONTENT_VERSION) })),
    });
    const seedTables = { lessons: [] } as never;
    mockOpenDatabaseSync.mockReturnValueOnce(local).mockReturnValueOnce(seed);
    mockReadSeedContentTables.mockReturnValue(seedTables);

    const result = await initializeDatabase();

    expect(result).toEqual({ mockedDrizzle: true });
    expect(mockOpenDatabaseSync).toHaveBeenCalledTimes(2);
    expect(mockEnsureLegacyCefrColumnsRemoved).toHaveBeenCalledWith(local);
    expect(mockEnsureSchemaV2).toHaveBeenCalledWith(local);
    expect(mockUpsertBundledContent).toHaveBeenCalledWith(
      local,
      seedTables,
      BUNDLED_CONTENT_VERSION
    );
    expect(seed.closeSync).toHaveBeenCalledTimes(1);
    expect(local.closeSync).not.toHaveBeenCalled();
    expect(mockDeleteDatabaseSync).toHaveBeenCalledWith("surayt_seed_tmp.db");
    expect(mockEnsureRuntimeTables).toHaveBeenCalledWith(local);
    expect(mockPrepareSrsStorage).toHaveBeenCalledWith(local);
    expect(mockDrizzle).toHaveBeenCalledWith(local, expect.any(Object));
  });

  test("a failed content update still opens the app and keeps the old version", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const { BUNDLED_CONTENT_VERSION, consumeContentSyncError, initializeDatabase } = loadClient();
    const local = makeHandle({
      getFirstSync: jest.fn((query: string) => {
        if (query.includes("sqlite_master")) return { count: 1 };
        if (query.includes("content_version"))
          return { value: String(BUNDLED_CONTENT_VERSION - 1) };
        return null;
      }),
    });
    const seed = makeHandle({
      getFirstSync: jest.fn(() => ({ value: String(BUNDLED_CONTENT_VERSION) })),
    });
    mockOpenDatabaseSync.mockReturnValueOnce(local).mockReturnValueOnce(seed);
    mockReadSeedContentTables.mockReturnValue({ lessons: [] } as never);
    mockUpsertBundledContent.mockImplementationOnce(() => {
      throw new Error("disk full");
    });

    await expect(initializeDatabase()).resolves.toEqual({ mockedDrizzle: true });

    expect(warn).toHaveBeenCalledWith("Failed to complete database migration:", expect.any(Error));
    expect(seed.closeSync).toHaveBeenCalledTimes(1);
    expect(local.closeSync).not.toHaveBeenCalled();
    expect(consumeContentSyncError()).toEqual({
      step: "upsert",
      fromVersion: BUNDLED_CONTENT_VERSION - 1,
      toVersion: BUNDLED_CONTENT_VERSION,
      error: new Error("disk full"),
    });
    expect(consumeContentSyncError()).toBeNull();
    warn.mockRestore();
  });

  test.each(["import", "read"] as const)(
    "a content update that fails at the %s step is remembered once",
    async (step) => {
      const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
      const { consumeContentSyncError, initializeDatabase } = loadClient();
      const local = makeHandle({
        getFirstSync: jest.fn((query: string) =>
          query.includes("sqlite_master") ? { count: 1 } : { value: "30" }
        ),
      });
      const error = new Error("no space left");
      mockOpenDatabaseSync.mockReturnValueOnce(local);
      if (step === "import") {
        mockImportDatabaseFromAssetAsync.mockRejectedValueOnce(error);
      } else {
        mockOpenDatabaseSync.mockImplementationOnce(() => {
          throw error;
        });
      }

      await expect(initializeDatabase()).resolves.toEqual({ mockedDrizzle: true });

      expect(consumeContentSyncError()).toMatchObject({ step, fromVersion: 30, error });
      expect(consumeContentSyncError()).toBeNull();
      warn.mockRestore();
    }
  );

  /** A local database one content version behind, with a working `app_meta` row store. */
  function makeOutdatedLocal(version: number) {
    const meta = new Map<string, string>();
    return makeHandle({
      getFirstSync: jest.fn((query: string, params?: string[]) => {
        if (query.includes("sqlite_master")) return { count: 1 };
        if (query.includes("content_version")) return { value: String(version - 1) };
        const value = meta.get(params?.[0] ?? "");
        return value === undefined ? null : { value };
      }),
      runSync: jest.fn((query: string, params: string[]) => {
        if (query.includes("INSERT")) meta.set(params[0], params[1]);
        else meta.delete(params[0]);
      }),
    });
  }

  test("a failed update is not copied again on the next start", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const first = loadClient();
    const local = makeOutdatedLocal(first.BUNDLED_CONTENT_VERSION);
    mockOpenDatabaseSync.mockReturnValue(local);
    mockImportDatabaseFromAssetAsync.mockRejectedValueOnce(new Error("no space left"));
    await first.initializeDatabase();

    const second = loadClient();
    await second.initializeDatabase();

    expect(mockImportDatabaseFromAssetAsync).toHaveBeenCalledTimes(1);
    // A half copied seed file goes too.
    expect(mockDeleteDatabaseSync).toHaveBeenCalledWith("surayt_seed_tmp.db");
    expect(second.consumeContentSyncError()).toBeNull();
    warn.mockRestore();
  });

  test("names the schema step and closes the seed handle before removing the file", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const { BUNDLED_CONTENT_VERSION, consumeContentSyncError, initializeDatabase } = loadClient();
    const seed = makeHandle({
      getFirstSync: jest.fn(() => ({ value: String(BUNDLED_CONTENT_VERSION) })),
    });
    mockOpenDatabaseSync
      .mockReturnValueOnce(makeOutdatedLocal(BUNDLED_CONTENT_VERSION))
      .mockReturnValueOnce(seed);
    mockEnsureSchemaV2.mockImplementationOnce(() => {
      throw new Error("database is locked");
    });

    await initializeDatabase();

    expect(consumeContentSyncError()).toMatchObject({ step: "schema" });
    expect(seed.closeSync.mock.invocationCallOrder[0]).toBeLessThan(
      mockDeleteDatabaseSync.mock.invocationCallOrder[0]
    );
    warn.mockRestore();
  });

  test("a probe that fails once never overwrites the learner's database", async () => {
    const probe = makeHandle({
      getFirstSync: jest.fn(() => {
        throw new Error("database is locked");
      }),
    });
    mockOpenDatabaseSync.mockReturnValueOnce(probe);

    const { initializeDatabase } = loadClient();

    await expect(initializeDatabase()).rejects.toThrow("database is locked");
    expect(probe.closeSync).toHaveBeenCalledTimes(1);
    expect(mockImportDatabaseFromAssetAsync).not.toHaveBeenCalled();
  });

  test("a database that cannot be opened for another reason is left alone", async () => {
    mockOpenDatabaseSync.mockImplementationOnce(() => {
      throw new Error("unable to open database file");
    });

    const { initializeDatabase } = loadClient();

    await expect(initializeDatabase()).rejects.toThrow("unable to open database file");
    expect(mockMoveSync).not.toHaveBeenCalled();
    expect(mockImportDatabaseFromAssetAsync).not.toHaveBeenCalled();
  });

  const damaged = (message: string) =>
    makeHandle({
      getFirstSync: jest.fn(() => {
        throw new Error(message);
      }),
    });

  test.each(["Error code : file is not a database", "database disk image is malformed"])(
    "a damaged database (%s) is set aside with its journals and replaced",
    async (message) => {
      const broken = damaged(message);
      const empty = makeHandle({ getFirstSync: jest.fn(() => ({ count: 0 })) });
      const fresh = makeHandle();
      mockOpenDatabaseSync
        .mockReturnValueOnce(broken)
        .mockReturnValueOnce(empty)
        .mockReturnValueOnce(fresh);
      jest.spyOn(console, "warn").mockImplementation(() => {});
      jest.spyOn(Date, "now").mockReturnValue(42);

      const { initializeDatabase, consumeFreshDatabaseImportFlag } = loadClient();
      await initializeDatabase();

      expect(mockMoveSync.mock.calls).toEqual([
        ["surayt.db-wal", "surayt-damaged-42.db-wal"],
        ["surayt.db-shm", "surayt-damaged-42.db-shm"],
        ["surayt.db", "surayt-damaged-42.db"],
      ]);
      expect(broken.closeSync).toHaveBeenCalled();
      expect(mockImportDatabaseFromAssetAsync).toHaveBeenCalledTimes(1);
      // The startup restore of the progress file only runs for a fresh import.
      expect(consumeFreshDatabaseImportFlag()).toBe(true);
      jest.restoreAllMocks();
    }
  );

  test("damage found after the probe is handled too, without replacing an earlier copy", async () => {
    mockExistingFiles.add("surayt-damaged-42.db");
    const local = makeHandle({ getFirstSync: jest.fn(() => ({ count: 1 })) });
    const empty = makeHandle({ getFirstSync: jest.fn(() => ({ count: 0 })) });
    mockOpenDatabaseSync
      .mockReturnValueOnce(local)
      .mockReturnValueOnce(empty)
      .mockReturnValueOnce(makeHandle());
    mockEnsureRuntimeTables.mockImplementationOnce(() => {
      throw new Error("database disk image is malformed");
    });
    jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.spyOn(Date, "now").mockReturnValue(42);

    const { initializeDatabase } = loadClient();
    await initializeDatabase();

    expect(mockMoveSync).toHaveBeenCalledWith("surayt.db", "surayt-damaged-43.db");
    jest.restoreAllMocks();
  });
});
