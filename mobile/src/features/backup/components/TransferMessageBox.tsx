import React from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react-native";
import { NoticeBox } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import type { TransferMessage } from "../hooks/useProgressTransferController";

/** Announces the outcome of saving or reading a progress file. */
export function TransferMessageBox({ message }: { message: TransferMessage | null }) {
  const theme = useSuryoyeTheme();
  if (!message) return null;
  const icon =
    message.tone === "success" ? (
      <CheckCircle2 size={17} color={theme.oliveText} />
    ) : message.tone === "error" ? (
      <AlertCircle size={17} color={theme.errorText} />
    ) : (
      <Info size={17} color={theme.primaryText} />
    );
  return (
    <NoticeBox testID="transfer-message" tone={message.tone} icon={icon} live>
      {message.text}
    </NoticeBox>
  );
}
