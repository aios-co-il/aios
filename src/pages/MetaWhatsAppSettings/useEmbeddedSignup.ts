import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { completeSignup } from "./completeSignup";
import { launchSignup } from "./launchSignup";
import { useSignupMessages } from "./useSignupMessages";
import { useSignupSession } from "./signupSession";
import type { MetaConfig, SignupMode } from "./types";

/** The Embedded Signup card's state: mode, PIN, progress and the launch action. */
export function useEmbeddedSignup(
  tenantId: string | null | undefined,
  config: MetaConfig | undefined,
  setShowManual: (show: boolean) => void,
) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<SignupMode>("coexistence");
  const [pin, setPin] = useState("");
  const [connecting, setConnecting] = useState(false);
  const session = useSignupSession();

  /** Completes the current attempt with what Meta returned. */
  async function finishSignup() {
    await completeSignup({
      tenantId,
      session,
      pin,
      queryClient,
      setShowManual,
      setConnecting,
    });
  }

  useSignupMessages(session, setConnecting, finishSignup);

  /** Opens Meta's dialog for the chosen mode. */
  async function launch() {
    await launchSignup({
      config,
      mode,
      pin,
      session,
      setConnecting,
      finishSignup,
    });
  }

  return { mode, setMode, pin, setPin, connecting, launch };
}
