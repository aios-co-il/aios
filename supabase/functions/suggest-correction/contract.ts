/** What the text boxes send: the words so far, and the organization they are written in. */
export type SuggestionRequest = { text: string; tenant_id?: string | null };

export type SuggestionAnswer = {
  /** Whether the organization has suggestions at all; when not, the client stops asking. */
  enabled: boolean;
  /** The whole text with its mistakes fixed, or null when there is nothing to suggest. */
  suggestion: string | null;
};

/** Longer texts are pasted, not typed. */
export const MAX_SUGGESTION_CHARS = 1_000;
