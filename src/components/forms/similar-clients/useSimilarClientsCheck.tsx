import { useState, type ReactElement } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  findSimilarClients,
  type NewClientDetails,
  type SimilarClients,
} from "./findSimilarClients";
import {
  SimilarClientsDialog,
  type SimilarClientsWarning,
} from "./SimilarClientsDialog";

type SimilarClientsCheck = {
  /** Runs `open` at once for a new client, or after the user confirms the warning. */
  checkThenOpen: (details: NewClientDetails, open: () => void) => Promise<void>;
  checking: boolean;
  dialog: ReactElement;
};

/** Warns before a client is opened twice in the organization. */
export function useSimilarClientsCheck(
  tenantId: string | null | undefined,
): SimilarClientsCheck {
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState<{
    warning: SimilarClientsWarning;
    open: () => void;
  } | null>(null);

  async function checkThenOpen(details: NewClientDetails, open: () => void) {
    setChecking(true);
    const warning = await warningFor(tenantId, details);
    setChecking(false);
    if (warning) {
      setPending({ warning, open });
    } else {
      open();
    }
  }

  return {
    checkThenOpen,
    checking,
    dialog: (
      <SimilarClientsDialog
        warning={pending?.warning ?? null}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          pending?.open();
          setPending(null);
        }}
      />
    ),
  };
}

/** What to warn about, or null when nothing similar exists. */
async function warningFor(
  tenantId: string | null | undefined,
  details: NewClientDetails,
): Promise<SimilarClientsWarning | null> {
  if (!tenantId) {
    return null; // Opening reports the missing organization itself.
  }
  try {
    const found: SimilarClients = await findSimilarClients(
      supabase,
      tenantId,
      details,
    );
    return found.clients.length || found.hidden ? found : null;
  } catch (error) {
    console.error("Similar client check failed", { tenantId, error });
    return "failed";
  }
}
