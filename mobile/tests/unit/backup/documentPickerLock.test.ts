import {
  PICKER_LOCK_MAX_MS,
  withDocumentPicker,
} from "../../../src/core/backup/documentPickerLock";

describe("withDocumentPicker", () => {
  test("never opens a second picker while one is open", async () => {
    let close: (value: string) => void = () => undefined;
    const first = withDocumentPicker("busy", () => new Promise<string>((r) => (close = r)));
    const second = jest.fn();
    expect(await withDocumentPicker("busy", second)).toBe("busy");
    expect(second).not.toHaveBeenCalled();
    close("picked");
    expect(await first).toBe("picked");
    expect(await withDocumentPicker("busy", async () => "again")).toBe("again");
  });

  test("is free again after cancelling and after an error", async () => {
    expect(await withDocumentPicker("busy", async () => "cancelled")).toBe("cancelled");
    await expect(
      withDocumentPicker("busy", async () => {
        throw new Error("picker failed");
      })
    ).rejects.toThrow("picker failed");
    expect(await withDocumentPicker("busy", async () => "ok")).toBe("ok");
  });

  test("an answer that never came does not block forever, nor free a newer lock", async () => {
    let lateAnswer: (value: string) => void = () => undefined;
    const lost = withDocumentPicker("busy", () => new Promise<string>((r) => (lateAnswer = r)), 0);
    let close: (value: string) => void = () => undefined;
    const newer = withDocumentPicker(
      "busy",
      () => new Promise<string>((r) => (close = r)),
      PICKER_LOCK_MAX_MS
    );
    lateAnswer("late");
    await lost;
    const third = await withDocumentPicker("busy", async () => "third", PICKER_LOCK_MAX_MS + 1);
    expect(third).toBe("busy");
    close("ok");
    expect(await newer).toBe("ok");
  });
});
