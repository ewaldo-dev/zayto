import { render, screen } from "@testing-library/react-native";
import ExamRoute from "../../../src/app/exam/[key]";
import LessonRoute from "../../../src/app/lesson/[id]";
import { checkExamAccess } from "../../../src/features/exam/examAccessGuard";
import type { LearningProgressSnapshot } from "../../../src/engine/learningProgress";
import { useRenewedPath } from "../../helpers/renewedPath";

const mockReplace = jest.fn();
const mockPush = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
}));

const mockGetById = jest.fn();
jest.mock("../../../src/core/db/repositories", () => ({
  lessonRepository: { getById: (id: string) => mockGetById(id) },
}));
jest.mock("../../../src/features/lesson/LessonScreen", () => ({
  __esModule: true,
  default: () => {
    const { Text: MockText } = jest.requireActual("react-native");
    return <MockText>les</MockText>;
  },
}));
jest.mock("../../../src/features/exam/ExamEntryScreen", () => ({
  __esModule: true,
  default: () => {
    const { Text: MockText } = jest.requireActual("react-native");
    return <MockText>toets</MockText>;
  },
}));

const OLD = { id: "lesson_03_slomo", coursePart: 0, orderIndex: 101 };
const ALPHABET = { id: "lesson_01_olafbeth-1", coursePart: 0, orderIndex: 98 };
const CURRENT = { id: "path_01", coursePart: 1, orderIndex: 1 };

beforeEach(() => {
  jest.clearAllMocks();
  useRenewedPath();
  mockGetById.mockImplementation((id: string) =>
    [OLD, ALPHABET, CURRENT].find((lesson) => lesson.id === id)
  );
});
afterEach(() => jest.restoreAllMocks());

describe("links to chapters of the old path", () => {
  it.each([
    ["lesson", LessonRoute, { id: OLD.id }],
    ["chapter exam", ExamRoute, { key: `chapter_${OLD.id}` }],
    ["phase exam", ExamRoute, { key: "phase_3" }],
  ])("an old %s goes to the learning path, and back never returns to it", async (_n, Screen, params) => {
    mockParams = params;
    await render(<Screen />);
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)/learn");
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.queryByText(/les|toets/)).toBeNull();
  });

  it.each([ALPHABET.id, CURRENT.id, "unknown"])("%s still opens as a lesson", async (id) => {
    mockParams = { id };
    await render(<LessonRoute />);
    expect(screen.getByText("les")).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("the live path opens every lesson as before", async () => {
    jest.restoreAllMocks();
    mockGetById.mockReturnValue(OLD);
    mockParams = { id: OLD.id };
    await render(<LessonRoute />);
    expect(screen.getByText("les")).toBeTruthy();
  });
});

it("refuses a new exam of a chapter that the renewed path does not know", () => {
  const progress = { chapterLocks: { path_01: { isLocked: false } }, phases: [] };
  const check = (targetId: string) =>
    checkExamAccess({ examType: "chapter", targetId }, progress as never as LearningProgressSnapshot);
  expect(check("path_01").allowed).toBe(true);
  expect(check("lesson_03_slomo").allowed).toBe(false);
  jest.restoreAllMocks();
  expect(check("lesson_03_slomo").allowed).toBe(true);
});
