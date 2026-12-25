import React from "react";
import { Pressable, Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { ScreenTopBar } from "../../../src/components/suryoye-ui/ScreenTopBar";

jest.mock("lucide-react-native", () => ({
  ArrowLeft: () => null,
}));

describe("ScreenTopBar", () => {
  test("renders default inline layout with title, subtitle, back button, and right slot", async () => {
    const onBack = jest.fn();
    const onRightPress = jest.fn();

    const { getByText, getByLabelText } = await render(
      <ScreenTopBar
        title="Schrijftraining"
        subtitle="Letter Olaf"
        onBack={onBack}
        right={
          <Pressable onPress={onRightPress}>
            <Text>Audio</Text>
          </Pressable>
        }
      />
    );

    expect(getByText("Schrijftraining")).toBeTruthy();
    expect(getByText("Letter Olaf")).toBeTruthy();

    await fireEvent.press(getByLabelText("Terug"));
    expect(onBack).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByText("Audio"));
    expect(onRightPress).toHaveBeenCalledTimes(1);
  });

  test("renders two-tier layout with kicker, right action pills, and untruncated 40-char title", async () => {
    const onBack = jest.fn();
    const longTitle = "Het verhaal van de grootmoeder en de vos";

    const { getByText } = await render(
      <ScreenTopBar
        layout="two-tier"
        centered
        kicker="QËRYONO 3.1"
        title={longTitle}
        onBack={onBack}
        right={
          <>
            <Text>90</Text>
            <Text>Oefenen</Text>
          </>
        }
      />
    );

    expect(getByText("QËRYONO 3.1")).toBeTruthy();
    expect(getByText("90")).toBeTruthy();
    expect(getByText("Oefenen")).toBeTruthy();

    const titleNode = getByText(longTitle);
    expect(titleNode.props.numberOfLines).toBeUndefined();
  });

  test("omits second title row in two-tier layout when title is undefined (Deel 1 case)", async () => {
    const { getByText, queryByText } = await render(
      <ScreenTopBar
        layout="two-tier"
        centered
        kicker="QËRYONO 3.1"
        onBack={jest.fn()}
        right={<Text>Oefenen</Text>}
      />
    );

    expect(getByText("QËRYONO 3.1")).toBeTruthy();
    expect(getByText("Oefenen")).toBeTruthy();
    expect(queryByText("Het verhaal van de grootmoeder en de vos")).toBeNull();
  });

  test("renders inline layout with kicker, titleAccessory, and untruncated title", async () => {
    const onBack = jest.fn();
    const { getByText, getByLabelText } = await render(
      <ScreenTopBar
        centered
        kicker="GRAMMATICA (SURCOFO)"
        title="Het lidwoord en meervoudsvormen"
        titleAccessory={<Text>ܣܘܪܥܳܦܐ</Text>}
        onBack={onBack}
      />
    );

    expect(getByText("GRAMMATICA (SURCOFO)")).toBeTruthy();
    expect(getByText("ܣܘܪܥܳܦܐ")).toBeTruthy();
    const titleNode = getByText("Het lidwoord en meervoudsvormen");
    expect(titleNode.props.numberOfLines).toBeUndefined();

    await fireEvent.press(getByLabelText("Terug"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
