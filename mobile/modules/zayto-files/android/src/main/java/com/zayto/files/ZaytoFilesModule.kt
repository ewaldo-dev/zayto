package com.zayto.files

import android.content.ContentResolver
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import android.provider.OpenableColumns
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import java.io.FileNotFoundException

/** Cloud providers such as Google Drive may need a moment before a new file is readable. */
private val READ_BACK_DELAYS_MS = longArrayOf(0, 500, 1000, 2000)

private const val ACCESS_FLAGS =
  Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION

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
        writeAndVerify(uri, content).also { if (it == "failed" || it == "no_access") deleteQuietly(uri) }
      }
    }

    // Like saveTextDocument, but keeps write access so the same file can be updated later.
    AsyncFunction("createLinkedDocument") Coroutine { fileName: String, mimeType: String, content: String ->
      val uri = createDocumentLauncher.launch(CreateDocumentInput(fileName, mimeType))
        ?: return@Coroutine mapOf("status" to "cancelled")
      withContext(Dispatchers.IO) {
        // Nothing was written yet, so an existing file the learner picked stays intact.
        if (!persistAccess(uri)) return@withContext mapOf("status" to "not_supported")
        val status = writeAndVerify(uri, content)
        if (status == "saved" || status == "unverified") {
          mapOf("status" to status, "uri" to uri.toString(), "name" to (displayName(uri) ?: fileName))
        } else {
          releaseAccess(uri)
          deleteQuietly(uri)
          mapOf("status" to "failed")
        }
      }
    }

    // Never deletes the file: a failed update is repeated at the next save point.
    AsyncFunction("writeLinkedDocument") Coroutine { uri: String, content: String ->
      withContext(Dispatchers.IO) { writeAndVerify(Uri.parse(uri), content) }
    }

    AsyncFunction("releaseLinkedDocument") Coroutine { uri: String ->
      releaseAccess(Uri.parse(uri))
    }
  }

  private suspend fun writeAndVerify(uri: Uri, content: String): String {
    val bytes = content.toByteArray(Charsets.UTF_8)
    try {
      val output = contentResolver.openOutputStream(uri, "wt") ?: return "failed"
      output.use { it.write(bytes) }
    } catch (_: SecurityException) {
      return "no_access"
    } catch (_: FileNotFoundException) {
      return "no_access"
    } catch (_: Exception) {
      return "failed"
    }
    for (waitMs in READ_BACK_DELAYS_MS) {
      delay(waitMs)
      if (matches(uri, bytes)) return "saved"
    }
    return "unverified"
  }

  private fun persistAccess(uri: Uri): Boolean =
    try {
      contentResolver.takePersistableUriPermission(uri, ACCESS_FLAGS)
      true
    } catch (_: SecurityException) {
      false
    }

  private fun releaseAccess(uri: Uri) {
    try {
      contentResolver.releasePersistableUriPermission(uri, ACCESS_FLAGS)
    } catch (_: SecurityException) {
      // Access was already gone.
    }
  }

  private fun displayName(uri: Uri): String? =
    try {
      contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
        ?.use { if (it.moveToFirst()) it.getString(0) else null }
    } catch (_: Exception) {
      null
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
