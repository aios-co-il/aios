package co.il.aios.carmen

import android.Manifest
import android.content.ContentUris
import android.content.Context
import android.content.pm.PackageManager
import android.provider.CalendarContract.Attendees
import android.provider.CalendarContract.Instances
import androidx.core.content.ContextCompat
import java.io.IOException

/**
 * The calendars shown on this phone, whichever account syncs them (Google, Outlook). Read only for
 * the user's own meeting rules ([MeetingRings]); nothing of it leaves the phone.
 */
object PhoneCalendar {
    const val PERMISSION = Manifest.permission.READ_CALENDAR

    fun isAllowed(context: Context): Boolean =
        ContextCompat.checkSelfPermission(context, PERMISSION) == PackageManager.PERMISSION_GRANTED

    /**
     * Meetings with an hour that overlap the time between [from] and [to], without cancelled ones
     * and ones the user declined. Blocking. Throws when the calendar can't be read, so its
     * meetings are never mistaken for cancelled.
     */
    fun meetings(context: Context, from: Long, to: Long): List<CalendarMeeting> {
        val window = Instances.CONTENT_URI.buildUpon()
            .also { ContentUris.appendId(it, from) }
            .also { ContentUris.appendId(it, to) }
            .build()
        val cursor = context.contentResolver.query(window, COLUMNS, WHERE, null, Instances.BEGIN)
            ?: throw IOException("The phone's calendar did not answer")
        return cursor.use {
            buildList {
                while (it.moveToNext()) {
                    add(
                        CalendarMeeting(
                            eventId = it.getLong(4),
                            title = it.getString(0).orEmpty().trim().ifEmpty { context.getString(R.string.meeting_untitled) },
                            beginMillis = it.getLong(1),
                            location = it.getString(2).orEmpty(),
                            details = it.getString(3).orEmpty(),
                        ),
                    )
                }
            }
        }
    }

    private val COLUMNS = arrayOf(Instances.TITLE, Instances.BEGIN, Instances.EVENT_LOCATION, Instances.DESCRIPTION, Instances.EVENT_ID)

    /** SQL drops a row whose column is null from a plain comparison, so both may be null. */
    private const val WHERE = "${Instances.VISIBLE} = 1 AND ${Instances.ALL_DAY} = 0" +
        " AND (${Instances.STATUS} IS NULL OR ${Instances.STATUS} != ${Instances.STATUS_CANCELED})" +
        " AND (${Instances.SELF_ATTENDEE_STATUS} IS NULL" +
        " OR ${Instances.SELF_ATTENDEE_STATUS} != ${Attendees.ATTENDEE_STATUS_DECLINED})"
}
