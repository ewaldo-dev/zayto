import { recordParadigmTurn } from "../../../src/engine/tracker";

const mockApplyParadigmTurn = jest.fn();
const mockReadStats = jest.fn();

jest.mock("../../../src/core/backup/progressBackupService", () => ({
  markProgressBackupDirty: () => mockReadStats(),
  scheduleDeferredProgressBackupSync: jest.fn(),
}));
jest.mock("../../../src/core/db/repositories", () => ({
  isMeaningQualifyingPillar: () => true,
  trackerRepository: {
    applyParadigmTurn: (...args: unknown[]) => mockApplyParadigmTurn(...args),
    getUserStats: () => mockReadStats(),
  },
}));

const TURN = {
  paradigmId: "par_hond",
  rating: 3 as const,
  isCardCorrect: true,
  passedPillars: ["vocabulary" as const],
  formOutcomes: [],
  responseTimeMs: 1000,
  xpEarned: 10,
  isLessonCompletion: true,
};

describe("recordParadigmTurn", () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockReadStats.mockImplementation(() => {
      throw new Error("locked");
    });
  });

  afterEach(() => warn.mockRestore());

  test("a failed refresh after the write is no failed save", async () => {
    await expect(recordParadigmTurn(TURN)).resolves.toEqual({ xpEarned: 10, rating: 3 });
    expect(mockApplyParadigmTurn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalled();
  });

  test("a failed write is passed on", async () => {
    mockApplyParadigmTurn.mockImplementationOnce(() => {
      throw new Error("disk full");
    });
    await expect(recordParadigmTurn(TURN)).rejects.toThrow("disk full");
  });
});
