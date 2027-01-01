package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayOutputStream

class VaultColumnsTest {
    private val bank = VaultEntry("Bank", "test-1", "dana", "https://bank.test")

    private fun read(text: String) = VaultImport.read(text.toByteArray())

    @Test
    fun `exports of browsers and password managers are read as they are`() {
        val files = listOf(
            // Chrome and Google's password manager.
            "name,url,username,password,note\nBank,https://bank.test,dana,test-1,",
            // Apple.
            "Title,URL,Username,Password,Notes,OTPAuth\nBank,https://bank.test,dana,test-1,,",
            // Bitwarden.
            "folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp\n" +
                ",,login,Bank,,,0,https://bank.test,dana,test-1,",
            // LastPass.
            "url,username,password,totp,extra,name,grouping,fav\nhttps://bank.test,dana,test-1,,,Bank,,0",
        )
        files.forEach { assertEquals(listOf(bank), read(it).entries) }
    }

    @Test
    fun `longer titles are understood by their words, in any order`() {
        val hebrew = read("סיסמה לאתר,כתובת אתר,שם הפלטפורמה,משתמש במערכת\ntest-1,https://bank.test,Bank,dana")
        assertEquals(listOf(bank), hebrew.entries)
        val marked = read("* Password:,Website link,Service name,User_name\ntest-1,https://bank.test,Bank,dana")
        assertEquals(listOf(bank), marked.entries)
    }

    @Test
    fun `a title is not taken for another one that shares its word`() {
        val found = read("שם הסיסמה,הערות על האתר,סיסמה,כתובת אתר (לא חובה),שם משתמש\nBank,ישן,test-1,https://bank.test,dana")
        assertEquals(listOf(bank.copy(notes = "ישן")), found.entries)
    }

    @Test
    fun `a first row that only mentions a password is a row`() {
        val found = read("my password,test-1\nBank,test-2")
        assertEquals(listOf("my password" to "test-1", "Bank" to "test-2"), found.entries.map { it.name to it.password })
        assertTrue(found.matches.fields.isEmpty())
    }

    @Test
    fun `what was matched and what is left out is reported`() {
        val matches = read("Title,Url,Username,Password,OTPAuth\nBank,https://bank.test,dana,test-1,x").matches
        val expected = mapOf(
            VaultField.NAME to "Title",
            VaultField.USER to "Username",
            VaultField.PASSWORD to "Password",
            VaultField.SITE to "Url",
        )
        assertEquals(expected, matches.fields)
        assertEquals(listOf("OTPAuth"), matches.leftOut)
    }

    @Test
    fun `the sample file offered in the vault imports in full`() {
        val found = VaultImport.read(ByteArrayOutputStream().also(VaultTemplate::write).toByteArray())

        assertEquals(setOf(VaultField.NAME, VaultField.USER, VaultField.PASSWORD, VaultField.SITE), found.matches.fields.keys)
        assertEquals(emptyList<String>(), found.matches.leftOut)
        assertTrue(found.complete)
        assertEquals(listOf("001234", "Example-2"), found.entries.map { it.password })
        assertEquals("", found.entries.last().site)
    }
}
