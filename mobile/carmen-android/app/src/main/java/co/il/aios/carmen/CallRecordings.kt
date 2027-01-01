package co.il.aios.carmen

import java.time.Instant
import java.time.ZoneId
import java.util.concurrent.TimeUnit

/** A sound file on the phone: [folder] as Android lists it ("Recordings/Call/"), [addedAt] in milliseconds. */
data class PhoneAudio(val id: Long, val name: String, val folder: String, val addedAt: Long) {
    /** The name (it usually holds who the call was with) and when it was saved, for the model to say. */
    fun spoken(zone: ZoneId = ZoneId.systemDefault()): String =
        "$name, מ-${ReminderTime.spoken(Instant.ofEpochMilli(addedAt).atZone(zone))}"
}

/** Picks the recordings that the phone's own dialer made out of all the sound files on the phone. */
object CallRecordings {
    // Samsung keeps them in "Recordings/Call" (older phones: "Call"); others in folders like
    // "MIUI/sound_recorder/call_rec" or "Recordings/Call Recordings".
    private val FOLDERS = setOf("call", "calls", "phonerecord")
    private const val FOLDER_PART = "callrec"

    /** Newer ones may still be wanted, so "tick all" never reaches them. */
    private const val OLD_DAYS = 30L

    /** The newest call recording, or the newest whose name holds [with]; null when there is none. */
    fun latest(audio: List<PhoneAudio>, with: String = ""): PhoneAudio? {
        val wanted = plain(with)
        return audio.filter { isCall(it.folder) && plain(it.name).contains(wanted) }.maxByOrNull { it.addedAt }
    }

    /** The call recordings saved more than [OLD_DAYS] days before [now] (in seconds), oldest first. */
    fun old(audio: List<StoredFile>, now: Long): List<StoredFile> =
        audio.filter { isCall(it.folder) && it.addedAt < now - TimeUnit.DAYS.toSeconds(OLD_DAYS) }.sortedBy { it.addedAt }

    private fun isCall(folder: String): Boolean = folder.split('/').map(::plain).any { it in FOLDERS || FOLDER_PART in it }

    private fun plain(text: String): String = text.lowercase().filter { it.isLetterOrDigit() }
}
