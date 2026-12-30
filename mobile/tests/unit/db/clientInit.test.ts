const mockOpenDatabaseSync = jest.fn();
const mockImportDatabaseFromAssetAsync = jest.fn();
const mockDeleteDatabaseSync = jest.fn();
const mockDrizzle = jest.fn((..._args: unknown[]) => ({ mockedDrizzle: true }));
const mockEnsureLegacyCefrColumnsRemoved = jest.fn();
const mockEnsureRuntimeTables = jest.fn();
const mockEnsureSentenceSchema = jest.fn();
const mockEnsureSchemaV2 = jest.fn();
const mockBackfillSrsMeaningQualified = jest.fn();
const mockReadSeedContentTables = jest.fn();
const mockUpsertBundledContent = jest.fn();
const mockPrepareSrsStorage = jest.fn();

jest.mock("expo-sqlite", () => ({
  openDatabaseSync: (...args: unknown[]) => mockOpenDatabaseSync(...args),
  importDatabaseFromAssetAsync: (...args: unknown[]) => mockImportDatabaseFromAssetAsync(...args),
  deleteDatabaseSync: (...args: unknown[]) => mockDeleteDatabaseSync(...args),
}));

jest.mock("drizzle-orm/expo-sqlite", () => ({
  drizzle: (...args: unknown[]) => mockDrizzle(...args),
}));

jest.mock("../../../src/db/clientSchemaBootstrap", () => ({
  backfillSrsMeaningQualified: (...args: unknown[]) => mockBackfillSrsMeaningQualified(...args),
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
}

function makeHandle(overrides: Partial<FakeHandle> = {}): FakeHandle {
  return {
    getFirstSync: jest.fn(),
    closeSync: jest.fn(),
    execSync: jest.fn(),
    getAllSync: jest.fn(() => []),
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

  test("a database that cannot be opened is left alone", async () => {
    mockOpenDatabaseSync.mockImplementationOnce(() => {
      throw new Error("file is not a database");
    });

    const { initializeDatabase } = loadClient();

    await expect(initializeDatabase()).rejects.toThrow("file is not a database");
    expect(mockImportDatabaseFromAssetAsync).not.toHaveBeenCalled();
  });
});
