package com.zayto.files

import android.content.ContentResolver
import android.net.Uri
import android.provider.DocumentsContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

/** Cloud providers such as Google Drive may need a moment before a new file is readable. */
private val READ_BACK_DELAYS_MS = longArrayOf(0, 500, 1000, 2000)

class ZaytoFilesModule : Module() {
  private val contentResolver: ContentResolver
    get() = (appContext.reactContext ?: throw Exceptions.ReactContextLost()).contentResolver

  override fun definition() = ModuleDefinition {
    Name("ZaytoFiles")

    lateinit var createDocumentLauncher: AppContextActivityResultLauncher<CreateDocumentInput, Uri?>

    RegisterActivityContracts {
      createDocumentLauncher = registerForActivityResult(CreateDocumentContract())
    }

    // Resolves to "saved" only after the stored bytes were read back and match, and to
    // "unverified" when writing succeeded but the provider did not return the same bytes.
    AsyncFunction("saveTextDocument") Coroutine { fileName: String, mimeType: String, content: String ->
      val uri = createDocumentLauncher.launch(CreateDocumentInput(fileName, mimeType))
        ?: return@Coroutine "cancelled"
      withContext(Dispatchers.IO) {
        val bytes = content.toByteArray(Charsets.UTF_8)
        if (!write(uri, bytes)) {
          deleteQuietly(uri)
          "failed"
        } else if (READ_BACK_DELAYS_MS.any { waitMs -> delay(waitMs); matches(uri, bytes) }) {
          "saved"
        } else {
          "unverified"
        }
      }
    }
  }

  private fun write(uri: Uri, bytes: ByteArray): Boolean =
    try {
      contentResolver.openOutputStream(uri, "wt")?.use { it.write(bytes) } != null
    } catch (_: Exception) {
      false
    }

  private fun matches(uri: Uri, bytes: ByteArray): Boolean =
    try {
      contentResolver.openInputStream(uri)?.use { it.readBytes() }?.contentEquals(bytes) == true
    } catch (_: Exception) {
      false
    }

  private fun deleteQuietly(uri: Uri) {
    try {
      DocumentsContract.deleteDocument(contentResolver, uri)
    } catch (_: Exception) {
      // Not every document provider supports deletion; the caller already reports a failure.
    }
  }
}
