import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { MetaAuthError, invokeMetaAuth } from "./metaAuth";

/** The Meta configuration check shown under the manual card. */
export function useDiagnose(tenantId: string | null | undefined) {
  return useMutation({
    mutationFn: async () =>
      (await invokeMetaAuth({
        action: "diagnose",
        tenant_id: tenantId,
      })) as Record<string, unknown>,
    onError: (error: Error) => toast.error(error.message),
  });
}

/** Removing a line from AIOS and finishing its Cloud API registration. */
export function useLineActions(tenantId: string | null | undefined) {
  const queryClient = useQueryClient();
  const [cloudRegisterPin, setCloudRegisterPin] = useState("");
  const disconnectMutation = useMutation({
    mutationFn: async (integrationId: string) => {
      const data = await invokeMetaAuth({
        action: "disconnect",
        tenant_id: tenantId,
        integration_id: integrationId,
      });
      if (!data?.success) {
        throw new MetaAuthError(data?.error || "הניתוק נכשל", data?.code);
      }
    },
    onSuccess: () => {
      toast.success("החיבור הוסר מ-AIOS");
      queryClient.invalidateQueries({
        queryKey: ["meta-whatsapp-integrations", tenantId],
      });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const registerCloudApiMutation = useMutation({
    mutationFn: async ({
      integrationId,
      pin,
    }: {
      integrationId: string;
      pin: string;
    }) => {
      const data = await invokeMetaAuth({
        action: "register_cloud_api",
        tenant_id: tenantId,
        integration_id: integrationId,
        pin,
      });
      if (!data?.success) {
        throw new MetaAuthError(
          data?.error || "הרישום נכשל",
          data?.code,
          undefined,
          data?.guidance,
        );
      }
      return data;
    },
    onSuccess: (data) => {
      toast.success(String(data?.message || "המספר רשום ל-Cloud API"));
      setCloudRegisterPin("");
      queryClient.invalidateQueries({
        queryKey: ["meta-whatsapp-integrations", tenantId],
      });
    },
    onError: (error: Error) => {
      const authError = error as MetaAuthError;
      toast.error(
        authError.guidance
          ? `${authError.message}\n${authError.guidance}`
          : authError.message,
        { duration: 15000 },
      );
    },
  });
  return {
    disconnectMutation,
    registerCloudApiMutation,
    cloudRegisterPin,
    setCloudRegisterPin,
  };
}

/** A connected line's actions as one value. */
export type LineActions = ReturnType<typeof useLineActions>;
