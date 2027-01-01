package co.il.aios.carmen

/** "[minutesBefore] minutes before every meeting", as the user asked for it (`phone_meeting_rules`). */
data class MeetingRule(
    val minutesBefore: Int,
    val meetings: Meetings,
    val titleContains: String,
    val sound: ReminderSound?,
) {
    /** Which meetings a rule is for; of two that ring at the same moment, the later one here wins. */
    enum class Meetings(val key: String) {
        ALL("all"),
        VIDEO("video"),
        ZOOM("zoom");

        companion object {
            fun of(key: String?): Meetings? = entries.firstOrNull { it.key == key }
        }
    }
}

/** A meeting in the phone's calendar. Its [title] may change; [eventId] stays. The call's link is in [location] or [details]. */
data class CalendarMeeting(
    val eventId: Long,
    val title: String,
    val beginMillis: Long,
    val location: String,
    val details: String,
) {

    val isZoom: Boolean get() = ZOOM_LINK.containsMatchIn("$location $details") || ZOOM_NAME.containsMatchIn("$title $location")
    val isVideo: Boolean get() = isZoom || VIDEO_LINK.containsMatchIn("$location $details")

    private companion object {
        val ZOOM_LINK = Regex("""zoom\.(us|com)/""", RegexOption.IGNORE_CASE)
        val ZOOM_NAME = Regex("""(?<!\p{L})(zoom|ב?זום)(?!\p{L})""", RegexOption.IGNORE_CASE)
        val VIDEO_LINK = Regex("""meet\.google\.com|teams\.(microsoft|live)\.com|webex\.com""", RegexOption.IGNORE_CASE)
    }
}

/** The rings the meeting rules ask for, from the meetings in the phone's calendar. */
object MeetingRings {
    /** A rule asked for just before a meeting, or a phone that was off, still rings this late. */
    private const val LATE_MS = 5 * 60_000L

    /** How far ahead meetings are set; every sync looks again. */
    const val AHEAD_MS = 24 * 60 * 60_000L

    /**
     * One ring per meeting and moment, also when two calendars hold it or two rules match it. Of
     * two calendars the same one is always taken, so a ring that is done stays done.
     */
    fun of(rules: List<MeetingRule>, meetings: List<CalendarMeeting>, now: Long): List<WantedRing> =
        rules.sortedByDescending { it.meetings.ordinal }
            .flatMap { rule -> meetings.sortedBy { it.eventId }.filter { matches(rule, it) }.map { ring(rule, it) } }
            .filter { it.atMillis > now - LATE_MS && it.atMillis < now + AHEAD_MS }
            .distinctBy { it.atMillis to it.text }

    private fun matches(rule: MeetingRule, meeting: CalendarMeeting): Boolean {
        val kind = when (rule.meetings) {
            MeetingRule.Meetings.ALL -> true
            MeetingRule.Meetings.VIDEO -> meeting.isVideo
            MeetingRule.Meetings.ZOOM -> meeting.isZoom
        }
        return kind && meeting.title.contains(rule.titleContains, ignoreCase = true)
    }

    private fun ring(rule: MeetingRule, meeting: CalendarMeeting): WantedRing = WantedRing(
        origin = "${WantedRing.MEETING}${meeting.beginMillis}:${rule.minutesBefore}:${meeting.eventId}",
        text = when (rule.minutesBefore) {
            0 -> meeting.title
            1 -> "בעוד דקה: ${meeting.title}"
            else -> "בעוד ${rule.minutesBefore} דקות: ${meeting.title}"
        },
        atMillis = meeting.beginMillis - rule.minutesBefore * 60_000L,
        kind = ReminderKind.MEETING,
        sound = rule.sound,
    )
}
