package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.nio.charset.Charset
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

class VaultImportTest {
    private fun csv(text: String) = VaultImport.read(text.toByteArray())

    private fun pairs(imported: VaultImported) = imported.entries.map { it.name to it.password }

    private fun problem(file: ByteArray) = assertThrows(VaultImportRefused::class.java) { VaultImport.read(file) }.problem

    /** An xlsx whose first sheet holds [rows] (XML), its second [others], and its shared texts [strings]. */
    private fun xlsx(
        rows: String,
        strings: String = "",
        sheetHead: String = "",
        others: String = "",
        target: String = "worksheets/sheet2.xml",
    ): ByteArray {
        val bytes = ByteArrayOutputStream()
        ZipOutputStream(bytes).use { zip ->
            fun part(name: String, content: String) {
                zip.putNextEntry(ZipEntry(name))
                zip.write(content.toByteArray())
            }
            // The first sheet of the book is not the first file.
            part("xl/worksheets/sheet1.xml", "<worksheet><sheetData>$others</sheetData></worksheet>")
            part("xl/worksheets/sheet2.xml", "$sheetHead<worksheet><sheetData>$rows</sheetData></worksheet>")
            part("xl/sharedStrings.xml", "<sst>$strings</sst>")
            part(
                "xl/workbook.xml",
                "<workbook xmlns:r=\"urn:r\"><sheets><sheet name=\"a\" sheetId=\"7\" r:id=\"rId2\"/>" +
                    "<sheet name=\"b\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>",
            )
            part(
                "xl/_rels/workbook.xml.rels",
                "<Relationships><Relationship Id=\"rId1\" Target=\"worksheets/sheet1.xml\"/>" +
                    "<Relationship Id=\"rId2\" Target=\"$target\"/></Relationships>",
            )
        }
        return bytes.toByteArray()
    }

    @Test
    fun `a plain file is name then password`() {
        assertEquals(listOf("ג'ימייל" to "test-1", "בנק" to "test-2"), pairs(csv("ג'ימייל,test-1\r\nבנק,test-2\r\n")))
    }

    @Test
    fun `columns are found by their titles in any order`() {
        assertEquals(listOf("בנק" to "test-1"), pairs(csv("\uFEFFסיסמה,הערה,שם\ntest-1,ישן,בנק")))
        assertEquals(listOf("בנק" to "test-1"), pairs(csv("לקוח,ססמה\nבנק,test-1")))
    }

    @Test
    fun `a browser's export keeps the users of one site apart`() {
        val found = csv("name,url,username,password,note\nsite,https://site.test,dana,test-1,\nsite,https://site.test,avi,test-2,")
        val site = "https://site.test"
        assertEquals(listOf(VaultEntry("site", "test-1", "dana", site), VaultEntry("site", "test-2", "avi", site)), found.entries)
    }

    @Test
    fun `a user, a site and notes are kept beside the password`() {
        val hebrew = csv("שם,שם משתמש,סיסמה,אתר,הערות\nבנק,dana,test-1,bank.test,סניף 12")
        assertEquals(listOf(VaultEntry("בנק", "test-1", "dana", "bank.test", "סניף 12")), hebrew.entries)
        // With no name column, the site is the name, and a row without a site goes by its user.
        val firefox = csv("url,username,password\nhttps://site.test,dana,test-1\n,avi,test-2")
        val site = "https://site.test"
        assertEquals(listOf(VaultEntry(site, "test-1", "dana", site), VaultEntry("avi", "test-2", "avi")), firefox.entries)
    }

    @Test
    fun `a password's name, user, password and address are found by their Hebrew titles`() {
        val found = csv("שם הססמה,שם משתמש,ססמה,כתובת אתר\nבנק,dana,test-1,bank.test\nמייל,avi,test-2,\n,rina,test-3,site.test")
        val expected = listOf(
            VaultEntry("בנק", "test-1", "dana", "bank.test"),
            VaultEntry("מייל", "test-2", "avi"),
            // Without a name, the entry goes by its site.
            VaultEntry("site.test", "test-3", "rina", "site.test"),
        )
        assertEquals(expected, found.entries)
        assertTrue(csv("שם הססמה,ססמה\nבנק,test-1").complete)

        // Versions 0.9.55 to 0.9.63 named these rows by the site, or without one by the user.
        val before = listOf(VaultEntry("bank.test", "test-1", "dana", "bank.test"), VaultEntry("avi", "test-2", "avi"))
        assertEquals(expected, VaultEntries.add(before, found.entries, found.savedBefore))
    }

    @Test
    fun `notes never name an entry`() {
        assertEquals(VaultImportProblem.NO_PASSWORDS, problem("notes,password\nקוד 4321,test-1".toByteArray()))
        assertEquals(VaultImportProblem.NO_PASSWORDS, problem("notes,comments,password\nישן,קוד 4321,test-1".toByteArray()))
        assertEquals(listOf(VaultEntry("dana", "test-1", "dana", notes = "קוד 4321")), csv("notes,user,password\nקוד 4321,dana,test-1").entries)
    }

    @Test
    fun `a file imported again replaces what older versions saved from it`() {
        fun again(file: String, saved: String): List<VaultEntry> {
            val found = csv(file)
            return VaultEntries.add(listOf(VaultEntry(saved, "test-1")), found.entries, found.savedBefore) - found.entries.toSet()
        }

        assertEquals(emptyList<VaultEntry>(), again("name,username,password\ndana,dana,test-1", "dana · dana"))
        assertEquals(emptyList<VaultEntry>(), again("url,name,username,password\nsite.test,site,dana,test-1", "site.test · dana"))
        assertEquals(emptyList<VaultEntry>(), again("notes,username,password\nישן,dana,test-1", "ישן · dana"))
        assertEquals(listOf(VaultEntry("other", "test-1")), again("name,password\na,test-1", "other"))
    }

    @Test
    fun `a password keeps its separators, quotes, line breaks and spaces`() {
        assertEquals(listOf("a" to "x,\"y\";\nz "), pairs(csv("name,password\na,\"x,\"\"y\"\";\nz \"")))
        assertEquals(listOf("a" to "x\"y"), pairs(csv("a,x\"y")))
    }

    @Test
    fun `the separator is the one that cuts every row alike`() {
        assertEquals(listOf("a" to "x,1", "b" to "y", "c" to "z,,2"), pairs(csv("a;x,1\nb;y\nc;z,,2")))
        assertEquals(listOf("a" to "x;1"), pairs(csv("sep=\t\r\na\tx;1")))
    }

    @Test
    fun `Excel's own encodings are read`() {
        val text = "שם\tסיסמה\nבנק\ttest-1"
        assertEquals(listOf("בנק" to "test-1"), pairs(VaultImport.read("\uFEFF$text".toByteArray(Charsets.UTF_16LE))))
        assertEquals(listOf("בנק" to "test-1"), pairs(VaultImport.read(text.toByteArray(Charset.forName("windows-1255")))))
    }

    @Test
    fun `rows without a name or a password are counted, not saved`() {
        val found = csv("name,password\na,test-1\nb,\n,test-2\n\n")
        assertEquals(listOf("a" to "test-1"), pairs(found))
        assertEquals(2, found.skipped)
    }

    @Test
    fun `an Excel file is read from its first sheet`() {
        val strings = "<si><t>שם</t></si><si><t>סיסמה</t></si>" +
            "<si><r><t>ב</t></r><r><t>נק</t></r><rPh><t>x</t></rPh></si><si><t>a_x005F_x0041_&amp;b</t></si>"
        val rows = "<row><c r=\"B1\" t=\"s\"><v>0</v></c><c r=\"D1\" t=\"s\"><v>1</v></c></row>" +
            "<row><c r=\"B2\" t=\"s\"><v>2</v></c><c r=\"D2\" t=\"s\"><v>3</v></c></row>" +
            "<row><c r=\"B3\" t=\"inlineStr\"><is><t>קוד</t></is></c><c r=\"D3\"><v>1.23456789012E+11</v></c></row>"
        assertEquals(listOf("בנק" to "a_x0041_&b", "קוד" to "123456789012"), pairs(VaultImport.read(xlsx(rows, strings))))
    }

    @Test
    fun `an Excel file is complete only when no other sheet holds anything`() {
        val rows = "<row><c><v>1</v></c><c><v>2</v></c></row>"
        assertTrue(VaultImport.read(xlsx(rows, others = "<row><c/></row>")).complete)
        assertFalse(VaultImport.read(xlsx(rows, others = rows)).complete)
    }

    @Test
    fun `Excel numbers, notes and paths are read as Excel shows them`() {
        val rows = "<row><c><v>1</v></c><c><v>1.23e+16</v></c></row>" +
            "<row><c><v>2</v></c><c><v>1E+1000000000</v></c></row>" +
            "<row><c><v>3</v></c><c t=\"inlineStr\"><is><t>ab</t><rPh><t>x</t></rPh></is></c></row>"
        val expected = listOf("1" to "12300000000000000", "2" to "1E+1000000000", "3" to "ab")
        assertEquals(expected, pairs(VaultImport.read(xlsx(rows, target = "./worksheets/../worksheets/sheet2.xml"))))
        assertEquals(expected, pairs(VaultImport.read(xlsx(rows, target = "/xl/worksheets/sheet2.xml"))))
    }

    @Test
    fun `a small file cannot unpack to fill the memory`() {
        val wide = "<row><c r=\"XFD1\"><v>1</v></c></row>".repeat(100)
        assertThrows(PickRefused::class.java) { VaultImport.read(xlsx(wide)) }

        val bytes = ByteArrayOutputStream()
        ZipOutputStream(bytes).use { zip ->
            zip.putNextEntry(ZipEntry("xl/media/unused.bin"))
            repeat(41) { zip.write(ByteArray(1024 * 1024)) }
        }
        assertThrows(PickRefused::class.java) { VaultImport.read(bytes.toByteArray()) }
    }

    @Test
    fun `a first row that may be a password is reported, not dropped in silence`() {
        assertEquals(1, csv("Dana,password\nAvi,test-1").skipped)
        assertTrue(csv("לקוח,סיסמה\nAvi,test-1").complete)
    }

    @Test
    fun `an unclear separator is refused unless a title settles it`() {
        assertEquals(VaultImportProblem.UNCLEAR_SEPARATOR, problem("a;x,1\nb;y,2".toByteArray()))
        assertEquals(listOf("a" to "x,1", "b" to "y,2"), pairs(csv("name;password\na;x,1\nb;y,2")))
    }

    @Test
    fun `files that hold no passwords say why`() {
        val oldExcel = byteArrayOf(0xD0.toByte(), 0xCF.toByte(), 0x11, 0xE0.toByte(), 0)
        assertEquals(VaultImportProblem.OLD_OR_LOCKED_EXCEL, problem(oldExcel))
        assertEquals(VaultImportProblem.NOT_A_TABLE, problem(byteArrayOf(1, 0, 2)))
        assertEquals(VaultImportProblem.NOT_A_TABLE, problem(xlsx("<row>")))
        assertEquals(VaultImportProblem.NOT_A_TABLE, problem(xlsx("", sheetHead = "<!DOCTYPE x [<!ENTITY a \"b\">]>")))
        assertEquals(VaultImportProblem.NO_PASSWORDS, problem("just text".toByteArray()))
        assertEquals(VaultImportProblem.NO_PASSWORDS, problem(ByteArray(0)))
    }

    @Test
    fun `an entry never prints its password`() {
        assertFalse("test-1" in VaultEntry("a", "test-1").toString())
    }
}
