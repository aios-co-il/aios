package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Test

class VaultEntriesTest {
    private val saved = listOf("בנק לאומי", "Gmail דוא\"ל", "אתר של בנק", "gmail.com").map { VaultEntry(it, "test-$it") }

    private fun search(query: String) = VaultEntries.search(saved, query).map { it.name }

    @Test
    fun `an empty search shows everything by name`() {
        assertEquals(listOf("Gmail דוא\"ל", "gmail.com", "אתר של בנק", "בנק לאומי"), search(" "))
    }

    @Test
    fun `any part of the name matches, names that start with it first`() {
        assertEquals(listOf("בנק לאומי", "אתר של בנק"), search("בנק"))
        assertEquals(listOf("Gmail דוא\"ל", "gmail.com"), search("GMA"))
        assertEquals(listOf("בנק לאומי"), search("לאו בנק"))
    }

    @Test
    fun `a password is not searched, and an unknown name finds nothing`() {
        assertEquals(emptyList<String>(), search("test"))
        assertEquals(emptyList<String>(), search("!"))
    }

    @Test
    fun `an import adds without losing a saved password`() {
        val old = VaultEntry("בנק", "test-1")
        val new = VaultEntry("בנק", "test-2")
        assertEquals(listOf(old, new), VaultEntries.add(listOf(old), listOf(old, new)))
    }
}
