// Shared with the frontend recordings lists, so every list leaves out the same rows.

/**
 * Marks a recording an agent only had transcribed: the row holds the transcript for the agent to
 * read back, and nobody chose to keep it. Recordings a person or an agent keeps never carry it.
 */
export const TRANSCRIPT_ONLY_PREFIX = "manual_agent_";

/** LIKE pattern of the transcript-only rows, for the lists that leave them out. */
export const TRANSCRIPT_ONLY_PATTERN = `${TRANSCRIPT_ONLY_PREFIX}%`;
