import { requireOptionalNativeModule } from "expo";
import { withDocumentPicker } from "./documentPickerLock";

export type SaveDocumentResult = "saved" | "unverified" | "cancelled" | "failed";

export type LinkedWriteResult = "saved" | "unverified" | "no_access" | "failed";

export type CreateLinkedDocumentResult =
  | { status: "saved" | "unverified"; uri: string; name: string }
  | { status: "cancelled" | "failed" | "not_supported" };

interface ZaytoFilesNativeModule {
  createLinkedDocument(
    fileName: string,
    mimeType: string,
    content: string
  ): Promise<{ status: string; uri?: string; name?: string }>;
  writeLinkedDocument(uri: string, content: string): Promise<string>;
  releaseLinkedDocument(uri: string): Promise<void>;
  saveTextDocument(fileName: string, mimeType: string, content: string): Promise<string>;
}

/**
 * Opens the Android "Save as" screen (including cloud folders such as Google Drive) through
 * the local `modules/zayto-files` module, which reads the stored file back before reporting
 * success. `unverified` means the file was written but could not be read back. Resolves to
 * `failed` in builds made before that native module existed.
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
  const result = await withDocumentPicker("cancelled", () =>
    native.saveTextDocument(fileName, mimeType, content)
  );
  return result === "saved" || result === "unverified" || result === "cancelled"
    ? result
    : "failed";
}

/** Creates a document and keeps permission to update it after the app restarts. */
export async function createLinkedDocument(
  fileName: string,
  mimeType: string,
  content: string
): Promise<CreateLinkedDocumentResult> {
  const native = requireOptionalNativeModule<ZaytoFilesNativeModule>("ZaytoFiles");
  if (!native) return { status: "failed" };
  const { status, uri, name } = await withDocumentPicker<{
    status: string;
    uri?: string;
    name?: string;
  }>({ status: "cancelled" }, () => native.createLinkedDocument(fileName, mimeType, content));
  if ((status === "saved" || status === "unverified") && uri) {
    return { status, uri, name: name ?? fileName };
  }
  return { status: status === "cancelled" || status === "not_supported" ? status : "failed" };
}

export async function writeLinkedDocument(
  uri: string,
  content: string
): Promise<LinkedWriteResult> {
  const native = requireOptionalNativeModule<ZaytoFilesNativeModule>("ZaytoFiles");
  if (!native) return "failed";
  const result = await native.writeLinkedDocument(uri, content);
  return result === "saved" || result === "unverified" || result === "no_access"
    ? result
    : "failed";
}

export async function releaseLinkedDocument(uri: string): Promise<void> {
  await requireOptionalNativeModule<ZaytoFilesNativeModule>("ZaytoFiles")?.releaseLinkedDocument(
    uri
  );
}
