import { AlphabetRepository } from "./AlphabetRepository";
import { AnalyticsRepository } from "./AnalyticsRepository";
import { ChapterStoryRepository } from "./ChapterStoryRepository";
import { ExamRepository } from "./ExamRepository";
import { FeedbackRepository } from "./FeedbackRepository";
import { LearningStartRepository } from "./LearningStartRepository";
import { LessonRepository } from "./LessonRepository";
import { MissedWordsRepository } from "./MissedWordsRepository";
import { ParadigmProgressRepository } from "./ParadigmProgressRepository";
import { ParadigmRepository } from "./ParadigmRepository";
import { ProgressBackupRepository } from "./ProgressBackupRepository";
import { ScriptSpeakingRepository } from "./ScriptSpeakingRepository";
import { SkippedCheckRepository } from "./SkippedCheckRepository";
import { SpeakingProgressRepository } from "./SpeakingProgressRepository";
import { ReadingProgressRepository } from "./ReadingProgressRepository";
import { ReminderRepository } from "./ReminderRepository";
import { ExamLevelOfferRepository } from "./ExamLevelOfferRepository";
import { SaveOfferRepository } from "./SaveOfferRepository";
import { StoreReviewRepository } from "./StoreReviewRepository";
import { StreakMomentRepository } from "./StreakMomentRepository";
import { StudyContentRepository } from "./StudyContentRepository";
import { TrackerRepository } from "./TrackerRepository";
import { UserPreferencesRepository } from "./UserPreferencesRepository";
import { WordRepository } from "./WordRepository";

export { BaseRepository, SuraytDrizzleDb } from "./BaseRepository";
export {
  AlphabetRepository,
  AlphabetAudioKind,
  AlphabetExampleItem,
  AlphabetLetterItem,
  AlphabetVowelItem,
  AlphabetVowelSystem,
} from "./AlphabetRepository";
export {
  StudyContentRepository,
  StudyTableCell,
  GrammarBlocksData,
  GrammarSectionItem,
  CultureNoteItem,
  ReadingScriptMode,
  ReadingViewMode,
  ReadingPreferences,
  ExerciseQuestionStatus,
  ReadingParagraphItem,
  ReadingGlossaryItem,
  ExerciseRowItem,
  LessonExerciseItem,
  ReadingTextItem,
  ScriptLessonProgressEntry,
  LearnerProfile,
  OnboardingPreferences,
} from "./StudyContentRepository";
export {
  ExamRepository,
  ExamResultRow,
  PersistedExamSession,
  ActiveExamSessionSummary,
} from "./ExamRepository";
export {
  FeedbackRepository,
  FeedbackCategory,
  FeedbackOutboxRow,
  FeedbackOutboxStatus,
  EnqueueFeedbackInput,
  MAX_FEEDBACK_ATTEMPTS,
} from "./FeedbackRepository";
export { isMeaningQualifyingPillar, isWordLearnedForCurriculum } from "./wordQualification";
export { WordRepository } from "./WordRepository";
export {
  LessonRepository,
  ChapterState,
  LessonWithProgress,
  LessonRoundData,
} from "./LessonRepository";
export { LearningStartRepository } from "./LearningStartRepository";
export { MissedWordsRepository } from "./MissedWordsRepository";
export { type ChapterParadigm, ParadigmProgressRepository } from "./ParadigmProgressRepository";
export {
  ParadigmRepository,
  ParadigmEntry,
  ParadigmFormEntry,
  ParadigmGroup,
} from "./ParadigmRepository";
export { ProgressBackupRepository } from "./ProgressBackupRepository";
export { RestoreProgressSnapshotResult } from "./progressSnapshotRestore";
export {
  AnalyticsRepository,
  VocabularyBreakdown,
  StruggleWordItem,
  HeatmapDayCell,
} from "./AnalyticsRepository";
export {
  DueParadigmReviewCard,
  DueReviewCard,
  DueScriptReviewCard,
  ParadigmQueueOptions,
} from "./reviewQueueQueries";
export {
  ScriptCategoryProgress,
  ScriptMasteryItem,
  ScriptMasteryBreakdown,
} from "./scriptMasteryQueries";

export {
  ChapterStoryRepository,
  ChapterStoryProgress,
  StoryCompletionResult,
  StoryTokenGlossEntry,
  StoryWordGloss,
} from "./ChapterStoryRepository";
export {
  SpeakingProgressRepository,
  SpeakingItemKind,
  SpeakingStatus,
  SpeakingOutcome,
  SpeakingMode,
  SpeakingItemRecord,
  SpeakingSummary,
} from "./SpeakingProgressRepository";
export {
  ScriptSpeakingRepository,
  ScriptSpeakingStatus,
  ScriptSpeakingOutcome,
  ScriptSpeakingMode,
  ScriptSpeakingItemRecord,
  ScriptSpeakingSummary,
} from "./ScriptSpeakingRepository";
export {
  TrackerRepository,
  TrackerAttemptInput,
  TrackerBatchAttemptEntry,
  TrackerActivityInput,
  TrackerCardDecision,
  TrackerDialogueAttemptInput,
  TrackerParadigmFormOutcome,
  TrackerParadigmTurnInput,
  ComputeNextCard,
} from "./TrackerRepository";
export {
  ReminderRepository,
  REMINDER_META_KEY,
  ReminderPreset,
  ReminderState,
} from "./ReminderRepository";
export { ReadingProgressRepository } from "./ReadingProgressRepository";
export { EXAM_LEVEL_OFFER_META_KEY, ExamLevelOfferRepository } from "./ExamLevelOfferRepository";
export { SaveOfferRepository, SaveOfferState } from "./SaveOfferRepository";
export { SkippedCheckRepository, SkippedWordCandidate } from "./SkippedCheckRepository";
export {
  StoreReviewRepository,
  STORE_REVIEW_META_KEY,
  StoreReviewState,
} from "./StoreReviewRepository";
export { STREAK_MOMENT_META_KEY, StreakMomentRepository } from "./StreakMomentRepository";
export {
  UserPreferencesRepository,
  CompleteOnboardingInput,
  CompleteOnboardingResult,
} from "./UserPreferencesRepository";
export type {
  DictionaryFilter,
  DictionarySortMode,
  ScriptDisplayMode,
  UserPreferences,
} from "../../preferences/userPreferencesModel";

export const alphabetRepository = new AlphabetRepository();
export const studyContentRepository = new StudyContentRepository();
export const readingProgressRepository = new ReadingProgressRepository();
export const examRepository = new ExamRepository();
export const feedbackRepository = new FeedbackRepository();
export const wordRepository = new WordRepository();
export const learningStartRepository = new LearningStartRepository();
export const lessonRepository = new LessonRepository();
export const missedWordsRepository = new MissedWordsRepository();
export const paradigmProgressRepository = new ParadigmProgressRepository();
export const paradigmRepository = new ParadigmRepository();
export const progressBackupRepository = new ProgressBackupRepository();
export const analyticsRepository = new AnalyticsRepository();
export const chapterStoryRepository = new ChapterStoryRepository();
export const speakingProgressRepository = new SpeakingProgressRepository();
export const scriptSpeakingRepository = new ScriptSpeakingRepository();
export const reminderRepository = new ReminderRepository();
export const examLevelOfferRepository = new ExamLevelOfferRepository();
export const saveOfferRepository = new SaveOfferRepository();
export const storeReviewRepository = new StoreReviewRepository();
export const streakMomentRepository = new StreakMomentRepository();
export const skippedCheckRepository = new SkippedCheckRepository();
export const trackerRepository = new TrackerRepository();
export const userPreferencesRepository = new UserPreferencesRepository();
export type { TrackerStats } from "./activityStatsQueries";
