import React from "react";
import { LearningNextAction } from "../../../engine/learningProgress";
import { DashboardHeroActionHandlers } from "./HeroCardParts";
import { ExpiredExamHeroCard, ResumeExamHeroCard } from "./HeroExamCards";
import { PhaseExamHeroCard, ScriptPhaseExamHeroCard } from "./HeroPhaseExamCards";
import { ChapterExamHeroCard, RemediateExamHeroCard } from "./HeroChapterCards";
import { CompletedHeroCard, LessonHeroCard, ScriptLessonHeroCard } from "./HeroLessonCards";

export interface DashboardHeroCardProps extends DashboardHeroActionHandlers {
  action: LearningNextAction;
  firstRoundNewWords: number | null;
}

export const DashboardHeroCard: React.FC<DashboardHeroCardProps> = ({
  action,
  firstRoundNewWords,
  onOpenLesson,
  onOpenExam,
  onOpenReview,
  onOpenScriptLesson,
  onOpenLearnPath,
  onExamExpired,
}) => {
  const handlers = {
    onOpenLesson,
    onOpenExam,
    onOpenReview,
    onOpenScriptLesson,
    onOpenLearnPath,
    onExamExpired,
  };

  switch (action.kind) {
    case "resume_exam":
      return <ResumeExamHeroCard action={action} {...handlers} />;
    case "expired_exam":
      return <ExpiredExamHeroCard action={action} {...handlers} />;
    case "script_lesson":
      return <ScriptLessonHeroCard action={action} {...handlers} />;
    case "script_phase_exam":
      return <ScriptPhaseExamHeroCard action={action} {...handlers} />;
    case "phase_exam":
      return <PhaseExamHeroCard action={action} {...handlers} />;
    case "remediate_exam":
      return <RemediateExamHeroCard action={action} {...handlers} />;
    case "chapter_exam":
      return <ChapterExamHeroCard action={action} {...handlers} />;
    case "lesson":
      return (
        <LessonHeroCard action={action} firstRoundNewWords={firstRoundNewWords} {...handlers} />
      );
    case "completed":
      return <CompletedHeroCard action={action} {...handlers} />;
  }
};
