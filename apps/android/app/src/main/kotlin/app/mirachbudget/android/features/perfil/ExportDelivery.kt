package app.mirachbudget.android.features.perfil

import android.content.ClipData
import android.content.Context
import android.content.Intent
import androidx.core.content.FileProvider
import java.io.File
import java.io.IOException

/**
 * Where the exported CSV goes (PRI-04): the Android framework calls, kept apart so
 * [PerfilViewModel] stays unit-testable.
 */
interface ExportDelivery {
    /** Removes what an earlier export left behind. Called when an export starts. */
    fun clearPrevious()

    /** Saves [bytes] as [fileName], exactly as given, and opens the share sheet with that file. */
    fun deliver(fileName: String, bytes: ByteArray)
}

/**
 * A cache subfolder exposed through the app's `FileProvider` (see `res/xml/file_paths.xml`) and an
 * `ACTION_SEND` chooser. Android cannot tell when the receiving app finished reading, so the file
 * is not deleted when the chooser closes; the next export clears the folder.
 */
class AndroidExportDelivery(private val context: Context) : ExportDelivery {
    private val folder get() = File(context.cacheDir, FOLDER)

    override fun clearPrevious() {
        folder.listFiles()?.forEach { it.delete() }
    }

    override fun deliver(fileName: String, bytes: ByteArray) {
        val file = try {
            folder.mkdirs()
            File(folder, fileName).also { it.writeBytes(bytes) }
        } catch (e: IOException) {
            // Not a network failure: it must not read as one.
            throw IllegalStateException("The export could not be saved", e)
        }
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        val send = Intent(Intent.ACTION_SEND)
            .setType(MIME_TYPE)
            .putExtra(Intent.EXTRA_STREAM, uri)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        // The grant of a chooser reaches the stream through its clip data.
        send.clipData = ClipData.newRawUri(fileName, uri)
        val chooser = Intent.createChooser(send, null)
        // PerfilRoute passes an Activity; anything else needs its own task to start one.
        if (context !is android.app.Activity) chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(chooser)
    }

    companion object {
        private const val FOLDER = "exports"
        private const val MIME_TYPE = "text/csv"
    }
}
