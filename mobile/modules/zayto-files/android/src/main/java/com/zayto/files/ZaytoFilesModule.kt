package com.zayto.files

import android.content.ContentResolver
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import android.provider.OpenableColumns
import android.system.ErrnoException
import android.system.Os
import android.system.OsConstants
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.cancel
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.withTimeoutOrNull
import java.io.ByteArrayOutputStream
import java.io.FileNotFoundException
import java.io.FileOutputStream
import java.io.OutputStream
import java.util.concurrent.ConcurrentHashMap

/** Cloud providers such as Google Drive may need a moment before a new file is readable. */
private val READ_BACK_DELAYS_MS = longArrayOf(0, 500, 1000, 2000)

/** A stalled document provider must never keep the app waiting forever. */
private const val PROVIDER_TIMEOUT_MS = 20_000L

/** Same limit as importing a progress file; anything larger is not one of ours. */
private const val MAX_READ_BYTES = 50 * 1024 * 1024

private const val ACCESS_FLAGS =
  Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION

class ZaytoFilesModule : Module() {
  private val contentResolver: ContentResolver
    get() = (appContext.reactContext ?: throw Exceptions.ReactContextLost()).contentResolver

  private val ioScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

  /** One lock per document, so a stalled provider never blocks saving somewhere else. */
  private val documentLocks = ConcurrentHashMap<String, Mutex>()

  override fun definition() = ModuleDefinition {
    Name("ZaytoFiles")

    OnDestroy { ioScope.cancel() }

    lateinit var createDocumentLauncher: AppContextActivityResultLauncher<CreateDocumentInput, Uri?>

    RegisterActivityContracts {
      createDocumentLauncher = registerForActivityResult(CreateDocumentContract())
    }

    // Resolves to "saved" only after the stored bytes were read back and match, and to
    // "unverified" when writing succeeded but the provider did not return the same bytes.
    AsyncFunction("saveTextDocument") Coroutine { fileName: String, mimeType: String, content: String ->
      val uri = createDocumentLauncher.launch(CreateDocumentInput(fileName, mimeType))
        ?: return@Coroutine "cancelled"
      withDocument(uri, "failed") { store(uri, content, deleteIfNew = true) }
    }

    // Like saveTextDocument, but keeps write access so the same file can be updated later.
    AsyncFunction("createLinkedDocument") Coroutine { fileName: String, mimeType: String, content: String ->
      val uri = createDocumentLauncher.launch(CreateDocumentInput(fileName, mimeType))
        ?: return@Coroutine mapOf("status" to "cancelled")
      if (!persistAccess(uri)) {
        // Best effort in the background, so a slow provider never delays the message.
        ioScope.launch { if (readBytes(uri)?.isEmpty() == true) deleteQuietly(uri) }
        return@Coroutine mapOf("status" to "not_supported")
      }
      val status = withDocument(uri, "failed") { store(uri, content, deleteIfNew = true) }
      if (status == "saved" || status == "unverified") {
        val name = withDocument(uri, fileName) { displayName(uri) ?: fileName }
        mapOf("status" to status, "uri" to uri.toString(), "name" to name)
      } else {
        releaseAccess(uri)
        mapOf("status" to "failed")
      }
    }

    // Never deletes the file: a failed update is repeated at the next save point.
    AsyncFunction("writeLinkedDocument") Coroutine { uri: String, content: String ->
      val document = Uri.parse(uri)
      withDocument(document, "failed") { store(document, content, deleteIfNew = false) }
    }

    AsyncFunction("releaseLinkedDocument") Coroutine { uri: String ->
      releaseAccess(Uri.parse(uri))
    }
  }

  /**
   * Runs provider work for one document at a time and gives up waiting after a timeout. While
   * earlier work on the same document is still stuck, new work fails at once instead of queueing.
   * The lock is only released by that earlier work, so an old write never lands after a newer one.
   */
  private suspend fun <T : Any> withDocument(uri: Uri, onTimeout: T, block: suspend () -> T): T {
    val lock = documentLocks.getOrPut(uri.toString()) { Mutex() }
    val work = ioScope.async {
      if (!lock.tryLock()) return@async onTimeout
      try {
        block()
      } finally {
        lock.unlock()
      }
    }
    return withTimeoutOrNull(PROVIDER_TIMEOUT_MS) { work.await() } ?: run {
      work.cancel()
      onTimeout
    }
  }

  /**
   * Writes and reads back the content. The picker can return a file that already holds saved
   * progress, so a failed write puts the earlier content back and only an empty file is deleted.
   */
  private suspend fun store(uri: Uri, content: String, deleteIfNew: Boolean): String {
    val previous = readBytes(uri)
    if (!currentCoroutineContext().isActive) {
      // The app already reported a timeout, so nothing may be written anymore. Past this point
      // the work always finishes, because a failed write must put the earlier content back.
      if (deleteIfNew && previous?.isEmpty() == true) deleteQuietly(uri)
      return "failed"
    }
    val bytes = content.toByteArray(Charsets.UTF_8)
    val error = write(uri, bytes)
    if (error != null) {
      if (previous != null && previous.isNotEmpty() && !matches(uri, previous)) write(uri, previous)
      if (deleteIfNew && previous?.isEmpty() == true) deleteWritten(uri)
      return error
    }
    for (waitMs in READ_BACK_DELAYS_MS) {
      delay(waitMs)
      if (matches(uri, bytes)) return "saved"
    }
    return "unverified"
  }

  /**
   * Android reports a write as done while the data may still not fit on a full phone. Waiting for
   * the storage itself surfaces that error in time to put the earlier content back.
   */
  private fun flushToStorage(output: OutputStream) {
    output.flush()
    val descriptor = (output as? FileOutputStream)?.fd ?: return
    try {
      Os.fsync(descriptor)
    } catch (error: ErrnoException) {
      // Cloud providers can hand out a pipe, which has no storage to wait for.
      if (error.errno != OsConstants.EINVAL && error.errno != OsConstants.ENOSYS) throw error
    }
  }

  /** Returns null on success. */
  private fun write(uri: Uri, bytes: ByteArray): String? {
    try {
      val output = contentResolver.openOutputStream(uri, "wt") ?: return "failed"
      output.use {
        it.write(bytes)
        flushToStorage(it)
      }
      return null
    } catch (_: SecurityException) {
      return "no_access"
    } catch (_: FileNotFoundException) {
      return "no_access"
    } catch (_: Exception) {
      return "failed"
    }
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
    readBytes(uri)?.contentEquals(bytes) == true

  /** Returns null when the document cannot be read or is too large to be a progress file. */
  private fun readBytes(uri: Uri): ByteArray? =
    try {
      contentResolver.openInputStream(uri)?.use { input ->
        val output = ByteArrayOutputStream()
        val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
        var count = input.read(buffer)
        while (count >= 0 && output.size() <= MAX_READ_BYTES) {
          output.write(buffer, 0, count)
          count = input.read(buffer)
        }
        if (count < 0) output.toByteArray() else null
      }
    } catch (_: Exception) {
      null
    }

  /**
   * Removes a document that was empty before Zayto wrote to it. Emptying it first frees the
   * space that a full phone needs, and never leaves half a progress file behind.
   */
  private fun deleteWritten(uri: Uri) {
    write(uri, ByteArray(0))
    deleteQuietly(uri)
  }

  private fun deleteQuietly(uri: Uri) {
    try {
      DocumentsContract.deleteDocument(contentResolver, uri)
    } catch (_: Exception) {
      // Not every document provider supports deletion; the caller already reports a failure.
    }
  }
}
