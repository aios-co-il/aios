import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

/** Entra ID codes for an organisation that requires an admin to approve the app first. */
const ADMIN_CONSENT_REQUIRED = /AADSTS(65001|90094|90095)/;

/**
 * Shows, once, the error an OAuth provider sent back with the redirect.
 * Supabase Auth returns a refused or failed sign-in (Google, Microsoft) to
 * the redirect address as `error` / `error_description`, in the query or
 * the fragment, and the SDK does not report it.
 */
export function useOAuthReturnError(onError: (message: string) => void) {
  const { search, hash } = useLocation();
  const shown = useRef(false);

  useEffect(() => {
    if (shown.current) {
      return;
    }

    const message = oauthReturnErrorMessage(search, hash);
    if (message) {
      shown.current = true;
      onError(message);
    }
  }, [search, hash, onError]);
}

/** The Hebrew text for an OAuth error in the query or fragment, or null when there is none. */
export function oauthReturnErrorMessage(
  search: string,
  hash: string,
): string | null {
  const params = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.replace(/^#/, ""));
  const error = params.get("error") ?? fragment.get("error");
  if (!error) {
    return null;
  }

  const description =
    params.get("error_description") ?? fragment.get("error_description") ?? "";
  if (ADMIN_CONSENT_REQUIRED.test(description)) {
    return "הארגון שלכם דורש אישור של מנהל המערכת ב-Microsoft 365 לפני ההתחברות.";
  }

  return description
    ? `ההתחברות לא הושלמה: ${description}`
    : "ההתחברות לא הושלמה.";
}
