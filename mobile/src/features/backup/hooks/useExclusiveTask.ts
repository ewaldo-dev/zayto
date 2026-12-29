import { useRef, useState } from "react";

export type BackupTask = "export" | "import" | "link";

export interface TransferMessage {
  tone: "success" | "error" | "info";
  text: string;
}

export interface ExclusiveTask {
  running: BackupTask | null;
  message: (TransferMessage & { task: BackupTask }) | null;
  /** Reads a ref, so a double tap within one render is already rejected. */
  isRunning: () => boolean;
  run: (task: BackupTask, action: () => Promise<void>) => Promise<void>;
  showMessage: (task: BackupTask, message: TransferMessage | null) => void;
}

/**
 * Lets one screen run a single save, restore, or link action at a time. The outcome message is
 * shared too, so starting an action clears an older message from any of the others. The status
 * of the linked file itself lives in the store and stays visible.
 */
export function useExclusiveTask(): ExclusiveTask {
  const [running, setRunning] = useState<BackupTask | null>(null);
  const [message, setMessage] = useState<ExclusiveTask["message"]>(null);
  const runningRef = useRef(false);

  return {
    running,
    message,
    isRunning: () => runningRef.current,
    run: async (task, action) => {
      if (runningRef.current) return;
      runningRef.current = true;
      setRunning(task);
      setMessage(null);
      try {
        await action();
      } finally {
        runningRef.current = false;
        setRunning(null);
      }
    },
    showMessage: (task, next) => setMessage(next && { ...next, task }),
  };
}
