import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { WordListRow } from "../../../src/components/suryoye-ui/WordListRow";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";

jest.mock("lucide-react-native", () => ({
  Volume2: () => null,
  Square: () => null,
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

const mockTriggerSelectionHaptic = triggerSelectionHaptic as jest.MockedFunction<
  typeof triggerSelectionHaptic
>;

describe("WordListRow", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("sanitizes parenthetical Serto annotations by default and pads with thin spaces", async () => {
    const { getByText } = await render(
      <WordListRow
        primaryText="Komen"
        secondaryText="oṯe"
        serto="ܐܳܬ݂ܶܐ (ܐܬܹ)"
        sertoPosition="trailing"
      />
    );

    expect(getByText("Komen")).toBeTruthy();
    expect(getByText("oṯe")).toBeTruthy();
    const sertoText = getByText("\u2009ܐܳܬ݂ܶܐ\u2009", { normalizer: (s) => s });
    expect(sertoText).toBeTruthy();
  });

  it("preserves parenthetical Serto when cleanSerto is false", async () => {
    const { getByText } = await render(
      <WordListRow primaryText="Olaf" serto="ܐ (ܐ)" cleanSerto={false} sertoPosition="leading" />
    );

    expect(getByText("\u2009ܐ (ܐ)\u2009")).toBeTruthy();
  });

  it("renders sibling Pressable buttons when both onPress and interactive audio are set", async () => {
    const onRowPress = jest.fn();
    const onAudioPress = jest.fn();

    const { getAllByRole, getByLabelText } = await render(
      <WordListRow
        primaryText="Huis"
        secondaryText="bayto"
        serto="ܒܰܝܬܐ"
        onPress={onRowPress}
        haptic
        accessibilityLabel="Open Huis"
        audio={{ onPress: onAudioPress, accessibilityLabel: "Beluister bayto" }}
      />
    );

    expect(getAllByRole("button")).toHaveLength(2);
    await fireEvent.press(getByLabelText("Open Huis"));
    expect(onRowPress).toHaveBeenCalledTimes(1);
    expect(mockTriggerSelectionHaptic).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByLabelText("Beluister bayto"));
    expect(onAudioPress).toHaveBeenCalledTimes(1);
  });

  it("omits bottom border when showDivider is false", async () => {
    const { getByTestId } = await render(
      <WordListRow testID="last-row" primaryText="Water" secondaryText="maye" showDivider={false} />
    );

    const row = getByTestId("last-row");
    const flatStyle = Array.isArray(row.props.style)
      ? Object.assign({}, ...row.props.style.filter(Boolean))
      : row.props.style;
    expect(flatStyle.borderBottomWidth).toBeUndefined();
  });
});
