package co.il.aios.carmen

import org.json.JSONArray
import org.json.JSONObject

/** An action the user asked for outside the app (WhatsApp, Claude, the site), waiting for a tap on the phone. */
data class PhoneRequest(
    val id: String,
    val tool: String,
    val arguments: JSONObject,
    val askedAt: Long,
    val expiresAt: Long,
) {
    /** Asking for the same thing again keeps the id and renews the time, so both tell one ask from another. */
    val ask: String get() = "$id:$askedAt"
}

/** What a sync announces now ([fresh]), and the asks it keeps as [announced] for the next one. */
data class RequestNews(val fresh: List<PhoneRequest>, val announced: Set<String>) {
    companion object {
        /** The request [onScreen] needs no notification, and isn't kept as announced: its screen may not show this ask. */
        fun of(waiting: List<PhoneRequest>, announced: Set<String>, onScreen: String?): RequestNews {
            val fresh = waiting.filter { it.ask !in announced && it.id != onScreen }
            return RequestNews(fresh, (waiting.filter { it.ask in announced } + fresh).map { it.ask }.toSet())
        }
    }
}

/** What came of taking a request: it may run now, or nothing runs. */
enum class TakenRequest { TAKEN, UNSUPPORTED, GONE }

/** What the phone sends to `phone_requests_open` and `phone_request_take`, and what comes back. */
object PhoneRequestWire {

    /**
     * All that may be asked from outside, whatever the server sends. Each one ends on the user's
     * own screen; dialing, sending and reading contacts stay out.
     */
    val TOOLS: List<String> =
        listOf(OpenApp.TOOL, Navigate.LOCATION_TOOL, PhoneTools.MEDIA_CONTROL) + TidyKind.entries.map { "${TidyPhone.TOOL}:${it.apiName}" }

    fun openBody(tenantId: String, deviceId: String): JSONObject = JSONObject()
        .put("p_tenant_id", tenantId)
        .put("p_device_id", deviceId)
        .put("p_tools", JSONArray(TOOLS))

    /** The waiting requests, newest first; one this version can't run is skipped. */
    fun parseOpen(answer: String): List<PhoneRequest> {
        val rows = JSONObject(answer).getJSONArray("requests")
        return List(rows.length()) { rows.getJSONObject(it) }
            .map { row ->
                PhoneRequest(
                    row.getString("id"), row.getString("tool"), row.getJSONObject("arguments"),
                    row.getLong("asked_at"), row.getLong("expires_at"),
                )
            }
            .filter(::canRun)
    }

    fun takeBody(id: String, deviceId: String): JSONObject = JSONObject().put("p_id", id).put("p_device_id", deviceId)

    /** Anything but a clear yes runs nothing. */
    fun parseTake(answer: String): TakenRequest = when (JSONObject(answer).optString("status")) {
        "taken" -> TakenRequest.TAKEN
        "unsupported" -> TakenRequest.UNSUPPORTED
        else -> TakenRequest.GONE
    }

    /** The request's id in a link's path, `/phone/<id>`; null when it is another address. */
    fun idIn(path: String?): String? = LINK_PATH.matchEntire(path.orEmpty())?.groupValues?.get(1)?.lowercase()

    fun media(request: PhoneRequest): MediaAction? = MediaAction.fromApiName(request.arguments.optString("action"))

    fun tidyKind(request: PhoneRequest): TidyKind? = TidyKind.entries.firstOrNull { it.apiName == request.arguments.optString("what") }

    fun appName(request: PhoneRequest): String = request.arguments.optString("app_name").trim()

    private fun canRun(request: PhoneRequest): Boolean = when (request.tool) {
        OpenApp.TOOL -> appName(request).isNotEmpty()
        Navigate.LOCATION_TOOL -> true
        PhoneTools.MEDIA_CONTROL -> media(request) != null
        TidyPhone.TOOL -> tidyKind(request) != null
        else -> false
    }

    private val LINK_PATH = Regex("/phone/([0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12})/?")
}
