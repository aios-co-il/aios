// What the microsoft-auth callback posts to the app window that opened the
// popup; shared by the edge function and the frontend.

/** The `type` of the message carrying the code to complete. */
export const MICROSOFT_CODE_MESSAGE = "microsoft_connect_code";

/** The `type` of the message when the connect failed before a code was handed over. */
export const MICROSOFT_ERROR_MESSAGE = "microsoft_connect_error";

/** Our error when the state is not valid; otherwise the error is Microsoft's own code. */
export const INVALID_STATE_ERROR = "invalid_state";

/** Microsoft's error when the user's organisation requires an admin to approve the app. */
export const ADMIN_CONSENT_ERROR = "admin_consent_required";

/** What the callback posts to the opener. */
export type MicrosoftPopupMessage =
  | { type: typeof MICROSOFT_CODE_MESSAGE; code: string; state: string }
  | { type: typeof MICROSOFT_ERROR_MESSAGE; state: string; error: string };
