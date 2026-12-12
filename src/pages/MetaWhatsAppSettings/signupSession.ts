import { type MutableRefObject, useRef } from "react";

/** What one Embedded Signup attempt has collected so far, kept across renders. */
export type SignupSession = {
  codeRef: MutableRefObject<string | null>;
  tokenRef: MutableRefObject<string | null>;
  sessionRef: MutableRefObject<{
    data: Record<string, unknown>;
    event: string | undefined;
  } | null>;
  completingRef: MutableRefObject<boolean>;
  sessionTimerRef: MutableRefObject<number | null>;
};

/** The refs of one page's Embedded Signup attempts. */
export function useSignupSession(): SignupSession {
  const codeRef = useRef<string | null>(null);
  const sessionRef = useRef<{
    data: Record<string, unknown>;
    event: string | undefined;
  } | null>(null);
  const completingRef = useRef(false);
  const sessionTimerRef = useRef<number | null>(null);
  const tokenRef = useRef<string | null>(null);
  return { codeRef, tokenRef, sessionRef, completingRef, sessionTimerRef };
}
