package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NavigationLinksTest {
    @Test
    fun `Waze drives at once to a found address and to a saved place`() {
        val found = NavigationLinks.waze("הרצל 5 תל אביב", FoundAddress("הרצל 5, תל אביב", 32.06, 34.77))
        assertEquals("https://waze.com/ul?ll=32.06,34.77&navigate=yes", found.url)
        assertTrue(found.startsAtOnce)

        val home = NavigationLinks.waze("home", null)
        assertEquals("https://waze.com/ul?favorite=home&navigate=yes", home.url)
        assertTrue(home.startsAtOnce)
    }

    @Test
    fun `Waze searches for a name, and the user still picks`() {
        val link = NavigationLinks.waze("Cafe A&B +1", null)
        assertEquals("https://waze.com/ul?q=Cafe%20A%26B%20%2B1&navigate=yes", link.url)
        assertFalse(link.startsAtOnce)
    }

    @Test
    fun `Google Maps navigates by car or on foot, and shows routes for public transport`() {
        assertEquals("google.navigation:q=Herzl%205&mode=d", NavigationLinks.googleMaps("Herzl 5", TravelMode.DRIVING).url)
        assertEquals("google.navigation:q=Herzl%205&mode=w", NavigationLinks.googleMaps("Herzl 5", TravelMode.WALKING).url)
        val transit = NavigationLinks.googleMaps("Herzl 5", TravelMode.TRANSIT)
        assertEquals("https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=Herzl%205", transit.url)
        assertFalse(transit.startsAtOnce)
    }

    @Test
    fun `an unknown way to travel is a drive, and an unknown app is none`() {
        assertEquals(TravelMode.DRIVING, TravelMode.of(""))
        assertEquals(TravelMode.TRANSIT, TravelMode.of("transit"))
        assertEquals(null, NavigationApp.of("moovit"))
    }

    @Test
    fun `a saved place is said in Hebrew, and a place keeps its name beside the address found`() {
        assertEquals("הבית", NavigationLinks.spoken("home", null))
        assertEquals("העבודה", NavigationLinks.spoken("work", null))
        assertEquals("קניון עזריאלי, דרך מנחם בגין 132", NavigationLinks.spoken("קניון עזריאלי", "דרך מנחם בגין 132"))
        assertEquals("הרצל 5, תל אביב", NavigationLinks.spoken("הרצל 5 תל אביב", "הרצל 5, תל אביב"))
        assertEquals("קניון עזריאלי", NavigationLinks.spoken("קניון עזריאלי", null))
    }
}
