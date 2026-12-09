import { fireEvent, render } from "@testing-library/react-native";
import OnboardingScreen from "../../../src/features/onboarding/OnboardingScreen";

jest.mock("lucide-react-native", () => ({
  ArrowLeft: () => null,
  ArrowRight: () => null,
  Check: () => null,
  GraduationCap: () => null,
  MoveLeft: () => null,
  Volume2: () => null,
  VolumeX: () => null,
}));

const mockReplace = jest.fn();
const mockSaveOnboardingPreferences = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({
    replace: mockReplace,
    push: jest.fn(),
    back: jest.fn(),
    canGoBack: () => false,
  }),
}));

jest.mock("../../../src/core/db/repositories", () => ({
  studyContentRepository: {
    saveOnboardingPreferences: (...args: unknown[]) => mockSaveOnboardingPreferences(...args),
  },
}));

describe("OnboardingScreen", () => {
  beforeEach(() => {
    mockReplace.mockReset();
    mockSaveOnboardingPreferences.mockReset();
  });

  test("routes new beginners directly into Lesson 1 with skipBriefing=1 after 2 steps", async () => {
    const { getByText } = await render(<OnboardingScreen />);

    expect(getByText("Leer stap voor stap Surayt lezen")).toBeTruthy();
    expect(getByText("Lees van rechts naar links")).toBeTruthy();

    await fireEvent.press(getByText("Volgende"));

    expect(getByText("Hoe bekend ben je met Surayt?")).toBeTruthy();
    await fireEvent.press(getByText("Start mijn eerste les"));

    expect(mockSaveOnboardingPreferences).toHaveBeenCalledWith({
      completed: true,
      learnerProfile: "beginner",
      scriptAutoPlayAudio: false,
      scriptSpeakingEnabled: true,
    });
    expect(mockReplace).toHaveBeenCalledWith("/alphabet/lesson/script_01_letters_a?skipBriefing=1");
  });

  test("routes experienced Serto readers directly to placement exam", async () => {
    const { getByText } = await render(<OnboardingScreen />);

    await fireEvent.press(getByText("Volgende"));
    await fireEvent.press(getByText("Ik kan Serto al lezen"));
    await fireEvent.press(getByText("Start leestest"));

    expect(mockSaveOnboardingPreferences).toHaveBeenCalledWith({
      completed: true,
      learnerProfile: "reader",
      scriptAutoPlayAudio: false,
      scriptSpeakingEnabled: true,
    });
    expect(mockReplace).toHaveBeenCalledWith("/alphabet/exam?mode=placement");
  });
});
