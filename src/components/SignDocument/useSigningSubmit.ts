import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatSignatureDate } from "@/lib/signatureDate";
import { fieldValueError } from "@/lib/signatureFieldValidation";
import { signingError } from "./signingError";
import type { SigningSession } from "./useSigningSession";

/** Sign and decline: the two answers a signer can send, plus the checks before signing. */
export function useSigningSubmit(
  session: SigningSession,
  token: string | undefined,
  fileBlocked: boolean,
) {
  const { myFields, fieldValues, missingRequired, primarySignature } = session;
  const signMutation = useMutation({
    mutationFn: async () => {
      if (missingRequired.length || !primarySignature) {
        throw new Error("יש למלא נכון את כל שדות החובה ולחתום");
      }
      const submittedValues = { ...fieldValues };
      for (const field of myFields) {
        if (field.type === "date" && submittedValues[field.id]) {
          submittedValues[field.id] = formatSignatureDate(
            submittedValues[field.id],
          );
        }
      }
      const response = await supabase.functions.invoke("submit-signature", {
        body: {
          token,
          signatureData: primarySignature,
          fieldValues: submittedValues,
          action: "sign",
        },
      });
      await signingError(response.data, response.error);
      if (!response.data?.ok) {
        throw new Error("החתימה לא נשמרה. נסה שוב.");
      }
    },
    onSuccess: () => {
      session.setOutcome("signed");
      toast.success("החתימה נשמרה בהצלחה!");
    },
    onError: (failure: Error) => toast.error(failure.message),
  });
  const declineMutation = useMutation({
    mutationFn: async () => {
      const response = await supabase.functions.invoke("submit-signature", {
        body: { token, action: "decline" },
      });
      await signingError(response.data, response.error);
      if (!response.data?.ok) {
        throw new Error("הסירוב לא נשמר. נסה שוב.");
      }
    },
    onSuccess: () => {
      session.setOutcome("declined");
      toast.info("סירבת לחתום על המסמך");
    },
    onError: (failure: Error) => toast.error(failure.message),
  });

  function trySign() {
    if (fileBlocked) {
      return;
    }
    if (missingRequired.length) {
      const first = missingRequired[0];
      session.setShowMissing(true);
      session.goToField(first);
      toast.error(
        fieldValueError(first.type, fieldValues[first.id]) ??
          "יש למלא את השדות החסרים — לחץ על שדה כדי לעבור אליו",
      );
      return;
    }
    signMutation.mutate();
  }

  return {
    trySign,
    decline: () => declineMutation.mutate(),
    signing: signMutation.isPending,
    busy: signMutation.isPending || declineMutation.isPending,
  };
}
