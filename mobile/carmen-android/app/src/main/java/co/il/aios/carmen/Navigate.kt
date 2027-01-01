package co.il.aios.carmen

import android.content.Context
import android.content.Intent
import android.location.Geocoder
import android.location.LocationManager
import android.net.Uri
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit

/** The assistant's tools for getting somewhere: a drive in Waze or Google Maps, and the phone's location switch. */
class Navigate(private val context: Context) {

    fun handles(name: String): Boolean = name == TOOL || name == LOCATION_TOOL

    /** Realtime function definitions; ElevenLabs keeps the same ones on its agent. */
    fun definitions(): List<JSONObject> = listOf(
        PhoneTools.tool(
            TOOL,
            "ניווט ליעד ב-Waze או בגוגל מפות, כשהמשתמש מבקש לנווט, לנסוע או להגיע למקום. " +
                "אחרי הקריאה אמרי לאן הניווט, לפי מה שהכלי ענה, ואם נשאר למשתמש ללחוץ על משהו.",
            JSONObject()
                .put(
                    "destination",
                    prop("הכתובת או שם המקום, עם העיר אם נאמרה. home כשהמשתמש אמר הביתה ו-work כשאמר לעבודה, בלי כתובת"),
                )
                .put("app", prop("רק כשהמשתמש ביקש אפליקציה מסוימת", NavigationApp.entries.map { it.apiName }))
                .put("mode", prop("walking להליכה, transit לתחבורה ציבורית, אחרת driving", TravelMode.entries.map { it.apiName })),
            listOf("destination"),
        ),
        PhoneTools.tool(
            LOCATION_TOOL,
            "הדלקת המיקום (GPS) בטלפון. אנדרואיד נותן רק למשתמש להדליק אותו, ולכן הכלי בודק אם הוא פועל, ואם לא פותח את המסך עם המתג.",
            JSONObject(),
            emptyList(),
        ),
    )

    /** Blocking. Never throws: problems come back as text the model can say. */
    fun run(name: String, args: JSONObject): PhoneTools.Result = PhoneTools.Result(
        runCatching { if (name == LOCATION_TOOL) turnOnLocation() else navigate(args) }
            .getOrElse { "הניווט נכשל: ${it.message.orEmpty().take(120)}" },
    )

    private fun navigate(args: JSONObject): String {
        val destination = args.words("destination").let { asked -> asked.lowercase().takeIf { it in NavigationLinks.SAVED_PLACES } ?: asked }
        if (destination.isEmpty()) return "לא נאמר לאן לנווט. שאלי את המשתמש."
        val mode = TravelMode.of(args.words("mode"))
        val asked = NavigationApp.of(args.words("app"))
        if (asked == NavigationApp.WAZE && mode != TravelMode.DRIVING) return "ב-Waze יש רק נהיגה. הציעי למשתמש גוגל מפות."
        val app = asked ?: preferred(mode) ?: return "לא מותקנת בטלפון אפליקציה שמתאימה לניווט הזה."
        if (!installed(app)) return "${app.spoken} לא מותקנת בטלפון."
        if (app == NavigationApp.GOOGLE_MAPS && destination in NavigationLinks.SAVED_PLACES) {
            return "בגוגל מפות צריך כתובת ולא רק בית או עבודה. שאלי את המשתמש מה הכתובת."
        }
        OtherApps.blocked(context)?.let { return it }

        val address = if (app == NavigationApp.WAZE && destination !in NavigationLinks.SAVED_PLACES) addressOf(destination) else null
        val link = when (app) {
            NavigationApp.WAZE -> NavigationLinks.waze(destination, address)
            NavigationApp.GOOGLE_MAPS -> NavigationLinks.googleMaps(destination, mode)
        }
        context.startActivity(
            Intent(Intent.ACTION_VIEW, Uri.parse(link.url)).setPackage(app.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        )
        val where = NavigationLinks.spoken(destination, address?.text)
        val opened = when {
            link.startsAtOnce -> "${app.spoken} נפתחה עם ניווט ל: $where."
            app == NavigationApp.WAZE -> "Waze נפתחה עם תוצאות החיפוש של \"$where\". המשתמש בוחר בה את המקום ומתחיל לנסוע."
            else -> "${app.spoken} נפתחה עם המסלולים ל: $where."
        }
        return if (locationOn()) opened else "$opened המיקום (GPS) כבוי בטלפון, ובלעדיו אין ניווט. אפשר לפתוח את המתג עם $LOCATION_TOOL."
    }

    /** Waze for a drive when it is there, as most drivers here use it; Google Maps for the rest. */
    private fun preferred(mode: TravelMode): NavigationApp? {
        val fits = if (mode == TravelMode.DRIVING) listOf(NavigationApp.WAZE, NavigationApp.GOOGLE_MAPS) else listOf(NavigationApp.GOOGLE_MAPS)
        return fits.firstOrNull(::installed)
    }

    private fun installed(app: NavigationApp): Boolean =
        context.packageManager.getLaunchIntentForPackage(app.packageName) != null

    /**
     * The one address with a house number that fits [destination], so Waze can drive at once. A
     * place's name, or a street found in several cities, is left for the user to pick in Waze.
     */
    private fun addressOf(destination: String): FoundAddress? = runCatching {
        if (!Geocoder.isPresent()) return null
        val search = CompletableFuture.supplyAsync {
            @Suppress("DEPRECATION") // The callback version needs Android 13.
            Geocoder(context, Locale.forLanguageTag("he-IL")).getFromLocationName(destination, 2).orEmpty()
        }
        val only = search.get(ADDRESS_WAIT_SECONDS, TimeUnit.SECONDS).singleOrNull() ?: return null
        if (only.subThoroughfare.isNullOrEmpty()) return null
        FoundAddress(only.getAddressLine(0) ?: destination, only.latitude, only.longitude)
    }.getOrNull()

    private fun turnOnLocation(): String {
        if (locationOn()) return "המיקום (GPS) כבר פועל."
        OtherApps.blocked(context)?.let { return it }
        context.startActivity(Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        return "המיקום כבוי. המסך עם המתג שלו נפתח, והמשתמש צריך להדליק אותו שם."
    }

    private fun locationOn(): Boolean = context.getSystemService(LocationManager::class.java).isLocationEnabled

    /** A text argument, empty when the model left it out or sent null. */
    private fun JSONObject.words(key: String): String = if (isNull(key)) "" else optString(key).trim()

    private fun prop(description: String, allowed: List<String>? = null) =
        JSONObject().put("type", "string").put("description", description)
            .apply { allowed?.let { put("enum", JSONArray(it)) } }

    companion object {
        private const val TOOL = "navigate"
        const val LOCATION_TOOL = "turn_on_gps"

        /** The voice model waits up to 20 seconds for a tool; without an address Waze searches itself. */
        private const val ADDRESS_WAIT_SECONDS = 4L
    }
}
