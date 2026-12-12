import { useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "./templatesApi";
import { templateBody, variableIndexes } from "./templateRules";
import type { MetaTemplate } from "./templateTypes";

type Line = { tenantId: string; integrationId: string };

/** The quick send dialog: picked template, recipient, body values and the send. */
export function useSendTemplate({ tenantId, integrationId }: Line) {
  const [sendTemplate, setSendTemplate] = useState<MetaTemplate | null>(null);
  const [recipientPhone, setRecipientPhone] = useState("");
  const [sendValues, setSendValues] = useState<Array<string>>([]);

  const sendVariables = useMemo(
    () => (sendTemplate ? variableIndexes(templateBody(sendTemplate)) : []),
    [sendTemplate],
  );
  const sendVariableKey = sendVariables.join(",");

  useEffect(() => {
    setSendValues(sendVariables.map(() => ""));
    setRecipientPhone("");
  }, [sendTemplate?.id, sendVariableKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendMutation = useMutation({
    mutationFn: async () => {
      if (!sendTemplate) {
        throw new Error("לא נבחרה תבנית");
      }
      const components = sendValues.length
        ? [
            {
              type: "body",
              parameters: sendValues.map((value) => ({
                type: "text",
                text: value,
              })),
            },
          ]
        : undefined;
      const { data, error } = await supabase.functions.invoke(
        "send-meta-whatsapp-message",
        {
          body: {
            tenantId,
            integrationId,
            phoneNumber: recipientPhone,
            template: {
              name: sendTemplate.name,
              language: sendTemplate.language,
              components,
            },
          },
        },
      );
      if (error) {
        throw error;
      }
      if (!data?.success) {
        throw new Error(data?.error || "שליחת התבנית נכשלה");
      }
    },
    onSuccess: () => {
      toast.success("הודעת התבנית נשלחה");
      setSendTemplate(null);
    },
    onError: (error) => toast.error(friendlyError(error)),
  });

  const canSend =
    Boolean(recipientPhone.replace(/\D/g, "")) &&
    sendValues.length === sendVariables.length &&
    sendValues.every(Boolean);

  return {
    sendTemplate,
    setSendTemplate,
    recipientPhone,
    setRecipientPhone,
    sendValues,
    setSendValues,
    sendVariables,
    sendMutation,
    canSend,
  };
}

/** The quick send state `useSendTemplate` returns. */
export type SendTemplateState = ReturnType<typeof useSendTemplate>;
