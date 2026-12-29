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
import kotlinx.coroutines.withContext

class ZaytoFilesModule : Module() {
  private val contentResolver: ContentResolver
    get() = (appContext.reactContext ?: throw Exceptions.ReactContextLost()).contentResolver

  override fun definition() = ModuleDefinition {
    Name("ZaytoFiles")

    lateinit var createDocumentLauncher: AppContextActivityResultLauncher<CreateDocumentInput, Uri?>

    RegisterActivityContracts {
      createDocumentLauncher = registerForActivityResult(CreateDocumentContract())
    }

    // Resolves to "saved" only after the stored bytes were read back and match.
    AsyncFunction("saveTextDocument") Coroutine { fileName: String, mimeType: String, content: String ->
      val uri = createDocumentLauncher.launch(CreateDocumentInput(fileName, mimeType))
        ?: return@Coroutine "cancelled"
      withContext(Dispatchers.IO) {
        if (writeAndVerify(uri, content.toByteArray(Charsets.UTF_8))) {
          "saved"
        } else {
          deleteQuietly(uri)
          "failed"
        }
      }
    }
  }

  private fun writeAndVerify(uri: Uri, bytes: ByteArray): Boolean =
    try {
      val output = contentResolver.openOutputStream(uri, "wt")
      if (output == null) {
        false
      } else {
        output.use { it.write(bytes) }
        contentResolver.openInputStream(uri)?.use { it.readBytes() }?.contentEquals(bytes) == true
      }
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
