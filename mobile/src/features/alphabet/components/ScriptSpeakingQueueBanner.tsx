import React from "react";
import { ScriptSpeakingSummary } from "../../../core/db/repositories";
import { SpeakingQueueBanner } from "../../../components/exercises/SpeakingQueueBanner";

interface ScriptSpeakingQueueBannerProps {
  summary: ScriptSpeakingSummary;
  onStartCatchUp: () => void;
}

/**
 * Thin alphabet wrapper delegating to the shared SpeakingQueueBanner.
 */
export const ScriptSpeakingQueueBanner: React.FC<ScriptSpeakingQueueBannerProps> = ({
  summary,
  onStartCatchUp,
}) => (
  <SpeakingQueueBanner
    summary={summary}
    unitLabelNl="klanken"
    showWhenOnlyUnspoken
    onStartCatchUp={onStartCatchUp}
  />
);
