package co.il.aios.carmen

/**
 * Which other project a request in a project call is for: "תעבירי לפיתוח לתקן את…" said to Lilo
 * goes straight to the development project instead of through Lilo's own.
 */
object ProjectHandOver {
    private const val START = "(?<!\\p{L})"
    private const val PASS = "$START(?:ו|ש|ל)?(?:תעביר|העביר|תעבר|תשלח|שלח|שלוח|תגיד|תבקש|תכתב|תפנ|תפני)\\p{L}{0,2}(?!\\p{L})"
    private const val SEPARATOR = "[\\s,:.!?\\-–—]"

    /** The project [question] opens with, or null. */
    fun opening(question: String, routes: List<ProjectRoute>): ProjectRoute? =
        routes.firstOrNull { route -> route.names().any { Regex("^\\s*$it(?=$|$SEPARATOR)", RegexOption.IGNORE_CASE).containsMatchIn(question) } }

    /** The project the user asked to pass a request to ("תעבירי ל-CTO", "תשלחי לצוות הפיתוח"), or null. */
    fun asked(text: String, routes: List<ProjectRoute>): ProjectRoute? =
        routes.firstOrNull { route ->
            route.names().any { name ->
                Regex("$PASS[^.!?\\n]{0,60}?${START}ל[-־–\\s]?(?:צוות\\s+)?ה?$name(?!\\p{L})", RegexOption.IGNORE_CASE)
                    .containsMatchIn(text)
            }
        }

    /** The names a user calls the project by, ready for a pattern. */
    private fun ProjectRoute.names(): List<String> = (aliases + word + label).distinct().map { Regex.escape(it) }
}
