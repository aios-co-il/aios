import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { signingError } from "./signingError";
import { UUID, type SigningRecipient } from "./signingTypes";

/** Loads the signer and document behind a signing link; null for a malformed token. */
export function useSigningRecipient(token: string | undefined) {
  return useQuery({
    queryKey: ["sign-recipient", token],
    queryFn: async () => {
      if (!token || !UUID.test(token)) {
        return null;
      }
      const response = await supabase.functions.invoke(
        "get-signature-document",
        { body: { token } },
      );
      await signingError(response.data, response.error);
      return response.data as {
        recipient: SigningRecipient | null;
        fileUrl: string | null;
        fileError?: string;
      };
    },
    enabled: !!token,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}
