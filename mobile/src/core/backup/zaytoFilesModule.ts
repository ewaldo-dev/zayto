import { requireOptionalNativeModule } from "expo";

export type SaveDocumentResult = "saved" | "unverified" | "cancelled" | "failed";

interface ZaytoFilesNativeModule {
  saveTextDocument(fileName: string, mimeType: string, content: string): Promise<string>;
}

/**
 * Opens the Android "Save as" screen (including cloud folders such as Google Drive) through
 * the local `modules/zayto-files` module, which reads the stored file back before reporting
 * success. `unverified` means the file was written but could not be read back. Resolves to `failed` in builds made before that native module existed.
 */
export async function saveTextDocument(
  fileName: string,
  mimeType: string,
  content: string
): Promise<SaveDocumentResult> {
  const native = requireOptionalNativeModule<ZaytoFilesNativeModule>("ZaytoFiles");
  if (!native) {
    console.warn("ZaytoFiles native module is missing; rebuild the app.");
    return "failed";
  }
  const result = await native.saveTextDocument(fileName, mimeType, content);
  return result === "saved" || result === "unverified" || result === "cancelled"
    ? result
    : "failed";
}
