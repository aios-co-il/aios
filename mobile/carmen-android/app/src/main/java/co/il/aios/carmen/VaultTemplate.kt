package co.il.aios.carmen

import java.io.OutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/**
 * The sample Excel file offered in the vault, with made-up rows. It is written here because the
 * repository keeps no data files. Its titles are ones [VaultColumns] knows.
 */
object VaultTemplate {
    private val rows = listOf(
        listOf("שם הסיסמה", "שם משתמש", "סיסמה", "כתובת אתר (לא חובה)"),
        listOf("דוגמה למחיקה: בנק", "dana@example.com", "001234", "https://bank.example.com"),
        listOf("דוגמה למחיקה: מייל", "dana", "Example-2", ""),
    )

    private const val HEAD = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>"""
    private const val MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
    private const val RELATIONS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    private const val PACKAGE = "http://schemas.openxmlformats.org/package/2006"
    private const val TYPES = "application/vnd.openxmlformats-officedocument.spreadsheetml"

    private const val TEXT_STYLE = 1
    private const val TITLE_STYLE = 2

    fun write(target: OutputStream) {
        ZipOutputStream(target).use { zip ->
            parts().forEach { (name, content) ->
                zip.putNextEntry(ZipEntry(name))
                zip.write((HEAD + content).toByteArray())
                zip.closeEntry()
            }
        }
    }

    private fun parts() = mapOf(
        "[Content_Types].xml" to """<Types xmlns="$PACKAGE/content-types">""" +
            """<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>""" +
            """<Default Extension="xml" ContentType="application/xml"/>""" +
            """<Override PartName="/xl/workbook.xml" ContentType="$TYPES.sheet.main+xml"/>""" +
            """<Override PartName="/xl/worksheets/sheet1.xml" ContentType="$TYPES.worksheet+xml"/>""" +
            """<Override PartName="/xl/styles.xml" ContentType="$TYPES.styles+xml"/></Types>""",
        "_rels/.rels" to """<Relationships xmlns="$PACKAGE/relationships">""" +
            """<Relationship Id="rId1" Type="$RELATIONS/officeDocument" Target="xl/workbook.xml"/></Relationships>""",
        "xl/workbook.xml" to """<workbook xmlns="$MAIN" xmlns:r="$RELATIONS"><sheets>""" +
            """<sheet name="סיסמאות" sheetId="1" r:id="rId1"/></sheets></workbook>""",
        "xl/_rels/workbook.xml.rels" to """<Relationships xmlns="$PACKAGE/relationships">""" +
            """<Relationship Id="rId1" Type="$RELATIONS/worksheet" Target="worksheets/sheet1.xml"/>""" +
            """<Relationship Id="rId2" Type="$RELATIONS/styles" Target="styles.xml"/></Relationships>""",
        "xl/styles.xml" to styles(),
        "xl/worksheets/sheet1.xml" to sheet(),
    )

    /** Number format 49 is text: Excel would otherwise drop the zeros a typed password starts with. */
    private fun styles() = """<styleSheet xmlns="$MAIN">""" +
        """<fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts>""" +
        """<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>""" +
        """<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>""" +
        """<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>""" +
        """<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>""" +
        """<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>""" +
        """<xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs>""" +
        """<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>"""

    private fun sheet(): String {
        val data = rows.withIndex().joinToString("") { (index, cells) ->
            val style = if (index == 0) TITLE_STYLE else TEXT_STYLE
            val filled = cells.withIndex().filter { it.value.isNotEmpty() }.joinToString("") { (column, text) ->
                """<c r="${'A' + column}${index + 1}" s="$style" t="inlineStr"><is><t>$text</t></is></c>"""
            }
            """<row r="${index + 1}">$filled</row>"""
        }
        return """<worksheet xmlns="$MAIN"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews>""" +
            """<cols><col min="1" max="4" width="30" style="$TEXT_STYLE" customWidth="1"/></cols>""" +
            """<sheetData>$data</sheetData></worksheet>"""
    }
}
