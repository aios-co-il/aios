package co.il.aios.carmen

/**
 * The engines of the voice picker (aios#1751): the user picks OpenAI or ElevenLabs, then a voice
 * of it. Engines come from the server's one voice list, in its order. Pure, so it is tested
 * without a phone.
 */
object VoiceEngines {

    /** The providers the list holds, each once, in the list's order. */
    fun of(choices: List<VoicePreference.Choice>): List<String> = choices.map { it.provider }.distinct()

    /** The voices of one provider, in the list's order. */
    fun voicesOf(choices: List<VoicePreference.Choice>, provider: String): List<VoicePreference.Choice> =
        choices.filter { it.provider == provider }
}
