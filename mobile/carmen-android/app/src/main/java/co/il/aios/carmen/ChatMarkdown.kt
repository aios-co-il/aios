package co.il.aios.carmen

/**
 * The little Markdown the brain writes in chat answers: paragraphs with **bold**, [links](https://…)
 * and bare addresses, and pipe tables (a daily update). Pure, so it is tested without a phone.
 */
object ChatMarkdown {

    sealed interface Block
    data class Paragraph(val text: String) : Block
    data class Table(val header: List<String>, val rows: List<List<String>>) : Block

    /** A styled run inside a paragraph: [start] inclusive, [end] exclusive, in the plain text. */
    data class Span(val start: Int, val end: Int, val url: String? = null, val bold: Boolean = false)

    /** A paragraph's text with the Markdown marks taken out, and where its bold runs and links are. */
    data class Inline(val text: String, val spans: List<Span>)

    private val SEPARATOR = Regex("""^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$""")
    private val INLINE = Regex("""\*\*(.+?)\*\*|\[([^\]]+)]\((https?://[^)\s]+)\)|(https?://[^\s<>()]+[^\s<>().,!?;:'"])""")

    /** [text] split into paragraphs and tables, in order. */
    fun blocks(text: String): List<Block> {
        val lines = text.lines()
        val blocks = mutableListOf<Block>()
        val paragraph = mutableListOf<String>()
        fun flush() {
            if (paragraph.isNotEmpty()) blocks += Paragraph(paragraph.joinToString("\n").trim('\n'))
            paragraph.clear()
        }
        var i = 0
        while (i < lines.size) {
            if (isRow(lines[i]) && i + 1 < lines.size && SEPARATOR.matches(lines[i + 1])) {
                flush()
                val header = cells(lines[i])
                val rows = mutableListOf<List<String>>()
                i += 2
                while (i < lines.size && isRow(lines[i])) rows += cells(lines[i++]).let { pad(it, header.size) }
                blocks += Table(header, rows)
                continue
            }
            paragraph += lines[i++]
        }
        flush()
        return blocks.filter { it !is Paragraph || it.text.isNotBlank() }
    }

    /** One paragraph's marks resolved; headings and list marks become plain text and bullets. */
    fun inline(paragraph: String): Inline {
        val source = paragraph.lines().joinToString("\n") { line ->
            line.replace(Regex("""^\s*#{1,6}\s+"""), "").replace(Regex("""^(\s*)[-*]\s+"""), "$1• ")
        }
        val out = StringBuilder()
        val spans = mutableListOf<Span>()
        var last = 0
        for (match in INLINE.findAll(source)) {
            out.append(source, last, match.range.first)
            val start = out.length
            val (bold, label, url, bare) = match.destructured
            when {
                bold.isNotEmpty() -> { out.append(bold); spans += Span(start, out.length, bold = true) }
                label.isNotEmpty() -> { out.append(label); spans += Span(start, out.length, url = url) }
                else -> { out.append(bare); spans += Span(start, out.length, url = bare) }
            }
            last = match.range.last + 1
        }
        out.append(source, last, source.length)
        return Inline(out.toString(), spans)
    }

    private fun isRow(line: String) = line.trim().let { it.startsWith("|") && it.count { c -> c == '|' } >= 2 }

    private fun cells(line: String): List<String> =
        line.trim().removePrefix("|").removeSuffix("|").split("|").map { it.trim().replace("**", "") }

    private fun pad(cells: List<String>, size: Int) =
        if (cells.size >= size) cells.take(size) else cells + List(size - cells.size) { "" }
}
