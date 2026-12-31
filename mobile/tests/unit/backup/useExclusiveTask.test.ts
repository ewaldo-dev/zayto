import { act, renderHook } from "@testing-library/react-native";
import { useExclusiveTask } from "../../../src/features/backup/hooks/useExclusiveTask";

test("a task that throws frees the screen for the next one", async () => {
  const { result } = await renderHook(() => useExclusiveTask());
  await act(async () => {
    await expect(
      result.current.run("import", async () => {
        throw new Error("picker crashed");
      })
    ).rejects.toThrow("picker crashed");
  });
  expect(result.current.running).toBeNull();
  expect(result.current.isRunning()).toBe(false);

  const next = jest.fn(async () => undefined);
  await act(() => result.current.run("import", next));
  expect(next).toHaveBeenCalledTimes(1);
});
