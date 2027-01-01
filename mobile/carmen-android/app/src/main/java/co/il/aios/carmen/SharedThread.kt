package co.il.aios.carmen

import co.il.aios.carmen.CarmenChat.Message
import co.il.aios.carmen.CarmenChat.Role
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter

/** Where a message of the thread was said; [api] is the server's name for it. */
enum class Surface(val api: String) { WHATSAPP("whatsapp"), APP("app"), CALL("call"), CLAUDE("claude") }

/**
 * The one thread the user has with a Claude project, or with their own Claude, on WhatsApp, in the
 * app, on calls and in Claude (`carmen_project_thread` and `own_claude_thread`, which show each
 * user only their own), and how it joins what this phone already shows. Pure.
 */
object SharedThread {
    const val LIMIT = 80
    private const val MAX_SHOWN = 200

    /** How long a message only this phone has stays: until the server has it, or it never got there. */
    private const val KEEP_LOCAL_MS = 24 * 60 * 60_000L

    /** A pause after which the time is shown again. */
    private const val PAUSE_MS = 3 * 60 * 60_000L

    fun body(routeId: String): JSONObject = JSONObject().put("p_route_id", routeId).put("p_limit", LIMIT)

    /** The function's rows (newest first) as messages, oldest first. Throws on anything else. */
    fun parse(json: String): List<Message> {
        val rows = JSONArray(json)
        return (0 until rows.length()).map { rows.getJSONObject(it) }.mapNotNull { row ->
            val role = Role.entries.firstOrNull { it.api == row.getString("role") } ?: return@mapNotNull null
            Message(
                role = role,
                text = row.getString("content").trim(),
                surface = Surface.entries.firstOrNull { it.api == row.getString("surface") } ?: Surface.APP,
                at = OffsetDateTime.parse(row.getString("created_at")).toInstant().toEpochMilli(),
                typedHere = false,
            )
        }.reversed()
    }

    /**
     * The [server]'s thread joined with the phone's [local] messages, by time: a message both have
     * shows once and keeps its pictures; one the server does not have yet stays; what the server's
     * page no longer reaches stays above it.
     */
    fun merge(server: List<Message>, local: List<Message>, now: Long): List<Message> {
        if (server.isEmpty()) return local
        val left = local.toMutableList()
        // From the newest, so a word said twice meets its own copy.
        val joined = server.reversed().map { said ->
            val index = left.indexOfLast { it.isCopyOf(said) }
            if (index < 0) return@map said
            val mine = left.removeAt(index)
            if (mine.pictures.isEmpty()) said.copy(typedHere = mine.typedHere)
            else said.copy(text = mine.text, pictures = mine.pictures, typedHere = mine.typedHere)
        }.reversed()

        val start = server.first().at
        val older = left.filter { it.surface != null && it.at < start }
        val waiting = left.filter { it.surface == null && now - it.at < KEEP_LOCAL_MS }
        return (older + joined + waiting).sortedBy { it.at }.takeLast(MAX_SHOWN)
    }

    private fun Message.isCopyOf(said: Message): Boolean =
        role == said.role && ChatPictures.turnText(text, pictures.size).trim() == said.text

    /** Whether the screen shows [a] and [b] alike, so the list need not be drawn again. */
    fun looksSame(a: Message, b: Message): Boolean =
        a.role == b.role && a.text == b.text && a.pictures == b.pictures && a.shownAs() == b.shownAs()

    /** Where the line above [message] says it was said, or null when [previous] came from there just before. */
    fun markOf(previous: Message?, message: Message): Surface? {
        val from = message.shownAs()
        if (message.callStart) return from
        if (previous == null) return message.surface
        val paused = message.surface != null && previous.at > 0 && message.at - previous.at >= PAUSE_MS
        return from.takeIf { paused || from != previous.shownAs() }
    }

    /** The time beside the mark: the hour, with the date on another day. Empty when it is not known. */
    fun timeOf(at: Long, now: Long, zone: ZoneId = ZoneId.systemDefault()): String {
        if (at <= 0) return ""
        val time = Instant.ofEpochMilli(at).atZone(zone)
        val today = Instant.ofEpochMilli(now).atZone(zone).toLocalDate()
        return time.format(DateTimeFormatter.ofPattern(if (time.toLocalDate() == today) "HH:mm" else "d.M HH:mm"))
    }

    private fun Message.shownAs(): Surface = surface ?: if (inCall) Surface.CALL else Surface.APP
}
