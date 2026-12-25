package co.il.aios.carmen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.nio.charset.Charset
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

class VaultImportTest {
    private fun csv(text: String) = VaultImport.read(text.toByteArray())

    private fun pairs(imported: VaultImported) = imported.entries.map { it.name to it.password }

    private fun problem(file: ByteArray) = assertThrows(VaultImportRefused::class.java) { VaultImport.read(file) }.problem

    /** An xlsx with one sheet holding [rows] (XML), and [strings] as its shared texts. */
    private fun xlsx(rows: String, strings: String = "", sheetHead: String = ""): ByteArray {
        val bytes = ByteArrayOutputStream()
        ZipOutputStream(bytes).use { zip ->
            fun part(name: String, content: String) {
                zip.putNextEntry(ZipEntry(name))
                zip.write(content.toByteArray())
            }
            // The first sheet of the book is not the first file.
            part("xl/worksheets/sheet1.xml", "<worksheet><sheetData><row><c><v>9</v></c></row></sheetData></worksheet>")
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
                    "<Relationship Id=\"rId2\" Target=\"worksheets/sheet2.xml\"/></Relationships>",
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
        assertEquals(listOf("site · dana" to "test-1", "site · avi" to "test-2"), pairs(found))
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
