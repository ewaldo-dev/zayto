import {
  type CreatedManagedPlayer,
  createAndStartManagedPlayer,
  disposeCreatedPlayer,
} from "./audioPlayerAdapter";
import { setVoiceActive } from "./cueClock";

/** Plays one short clip beside the main player, which may hold a paused story or reading clip. */
export class AudioPreviewPlayer {
  private readonly voice = Symbol("preview");
  private current: CreatedManagedPlayer | null = null;
  private requestId = 0;

  public stop(): void {
    this.requestId += 1;
    this.dispose();
  }

  public async play(
    resolveSource: (isCurrent: () => boolean) => Promise<string | null>,
    playbackRate: number
  ): Promise<boolean> {
    this.stop();
    const requestId = this.requestId;
    const isCurrent = () => requestId === this.requestId;
    setVoiceActive(this.voice, true);
    try {
      const sourceUri = await resolveSource(isCurrent);
      if (isCurrent() && sourceUri) {
        const created = await createAndStartManagedPlayer(sourceUri, playbackRate, {
          isCurrent,
          onFinished: () => this.dispose(),
          onError: () => this.dispose(),
        });
        if (created && isCurrent()) {
          this.current = created;
          return true;
        }
        if (created) disposeCreatedPlayer(created);
      }
    } catch {
      // A preview is optional: without it the learner still reads the word.
    }
    if (isCurrent()) this.dispose();
    return false;
  }

  private dispose(): void {
    const created = this.current;
    this.current = null;
    if (created) disposeCreatedPlayer(created);
    setVoiceActive(this.voice, false);
  }
}
