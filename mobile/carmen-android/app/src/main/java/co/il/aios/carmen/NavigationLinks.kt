package co.il.aios.carmen

import java.net.URLEncoder

/** An address with a house number that Android's address search found, and the only one it found. */
data class FoundAddress(val text: String, val latitude: Double, val longitude: Double)

/** A navigation app that [Navigate] can start, by the name the model gives it. */
enum class NavigationApp(val apiName: String, val spoken: String, val packageName: String) {
    WAZE("waze", "Waze", "com.waze"),
    GOOGLE_MAPS("google_maps", "גוגל מפות", "com.google.android.apps.maps"),
    ;

    companion object {
        fun of(name: String): NavigationApp? = entries.firstOrNull { it.apiName == name }
    }
}

/** How to get there; only Google Maps knows the ways besides driving. */
enum class TravelMode(val apiName: String) {
    DRIVING("driving"),
    WALKING("walking"),
    TRANSIT("transit"),
    ;

    companion object {
        fun of(name: String): TravelMode = entries.firstOrNull { it.apiName == name } ?: DRIVING
    }
}

/** The link that starts a drive in each app, and whether the drive starts without another tap. */
data class NavigationLink(val url: String, val startsAtOnce: Boolean)

object NavigationLinks {
    /** The places Waze saves under its own names. */
    val SAVED_PLACES = listOf("home", "work")

    /**
     * Waze drives at once to a saved place or to coordinates; for words it lists what it found
     * and the user picks (https://developers.google.com/waze/deeplinks).
     */
    fun waze(destination: String, address: FoundAddress?): NavigationLink = when {
        destination in SAVED_PLACES -> NavigationLink("$WAZE?favorite=$destination&navigate=yes", startsAtOnce = true)
        address != null -> NavigationLink("$WAZE?ll=${address.latitude},${address.longitude}&navigate=yes", startsAtOnce = true)
        else -> NavigationLink("$WAZE?q=${encoded(destination)}&navigate=yes", startsAtOnce = false)
    }

    /** Google Maps finds the words itself. Public transport has no turn by turn: its routes are shown. */
    fun googleMaps(destination: String, mode: TravelMode): NavigationLink = when (mode) {
        TravelMode.DRIVING -> NavigationLink("$GOOGLE${encoded(destination)}&mode=d", startsAtOnce = true)
        TravelMode.WALKING -> NavigationLink("$GOOGLE${encoded(destination)}&mode=w", startsAtOnce = true)
        TravelMode.TRANSIT -> NavigationLink(
            "https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=${encoded(destination)}",
            startsAtOnce = false,
        )
    }

    /**
     * Where the drive goes, as the assistant says it: a place keeps the name the user gave it, with
     * the street address that was found beside it, so a wrong match can be heard.
     */
    fun spoken(destination: String, address: String?): String = when {
        destination == "home" -> "הבית"
        destination == "work" -> "העבודה"
        address == null -> destination
        destination.any(Char::isDigit) -> address
        else -> "$destination, $address"
    }

    /** Percent-encoded, with %20 for a space: a + would be read as part of the name. */
    private fun encoded(text: String): String = URLEncoder.encode(text, "UTF-8").replace("+", "%20")

    private const val WAZE = "https://waze.com/ul"
    private const val GOOGLE = "google.navigation:q="
}
