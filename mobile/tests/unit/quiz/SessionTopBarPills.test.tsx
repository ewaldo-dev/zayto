import React from "react";
import { render } from "@testing-library/react-native";
import { PILL_ROW_HIT_SLOP } from "@suryoye-ui";
import {
  SessionMutedPill,
  SessionSoundPill,
} from "../../../src/features/quiz/components/SessionTopBarPills";

test("adjacent session pills extend their tap area up and down only", async () => {
  const { getByRole } = await render(
    <>
      <SessionSoundPill silentMode={false} onToggle={jest.fn()} />
      <SessionMutedPill channel="writing" onUnmute={jest.fn()} />
    </>
  );
  expect(getByRole("switch").props.hitSlop).toEqual(PILL_ROW_HIT_SLOP);
  expect(getByRole("button").props.hitSlop).toEqual(PILL_ROW_HIT_SLOP);
});
