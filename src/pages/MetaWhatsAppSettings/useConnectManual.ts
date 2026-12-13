import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { MetaAuthError, invokeMetaAuth } from "./metaAuth";
import type { ManualForm } from "./useManualForm";

/** Connects the selected numbers with the manual token and PIN. */
export function useConnectManual(
  tenantId: string | null | undefined,
  form: ManualForm,
  selectedPhonesNeedPin: boolean,
) {
  const queryClient = useQueryClient();
  const {
    selectedPhones,
    manualPin,
    manualToken,
    manualBusinessId,
    setManualPin,
    setSelectedPhones,
  } = form;
  return useMutation({
    mutationFn: async () => {
      const selections = selectedPhones
        .map((value) => {
          const [wabaId, phoneNumberId] = value.split("::");
          return { wabaId, phoneNumberId };
        })
        .filter((selection) => selection.wabaId && selection.phoneNumberId);
      if (!selections.length) {
        throw new Error("יש לבחור לפחות מספר אחד");
      }
      if (selectedPhonesNeedPin && !/^\d{6}$/.test(manualPin)) {
        document.getElementById("meta-wa-manual-pin-top")?.focus();
        throw new Error(
          "המספר שבחרתם עדיין Pending — הזינו PIN בן 6 ספרות בראש החיבור הידני ואז לחצו חיבור",
        );
      }
      const selectedWabas = [
        ...new Set(selections.map((selection) => selection.wabaId)),
      ];
      const data = await invokeMetaAuth({
        action: "connect_manual",
        tenant_id: tenantId,
        ...(manualToken.trim() ? { access_token: manualToken.trim() } : {}),
        ...(selectedWabas.length === 1 ? { waba_id: selectedWabas[0] } : {}),
        business_id: manualBusinessId.trim(),
        phone_number_ids: selections.map(
          (selection) => selection.phoneNumberId,
        ),
        pin: manualPin,
      });
      if (!data?.success) {
        throw new MetaAuthError(data?.error || "החיבור לא הושלם", data?.code);
      }
      return data;
    },
    onSuccess: async (data) => {
      const count = data.connections?.length ?? selectedPhones.length;
      toast.success(
        `${count === 1 ? "מספר WhatsApp חובר" : `${count} מספרי WhatsApp חוברו`} בהצלחה`,
      );
      if (data.warnings?.length) {
        toast.warning("החיבור הושלם, אך סנכרון היסטוריה חלקי.");
      }
      setManualPin("");
      setSelectedPhones([]);
      await queryClient.invalidateQueries({
        queryKey: ["meta-whatsapp-config", tenantId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["meta-whatsapp-integrations", tenantId],
      });
    },
    onError: (error: Error) => {
      if (
        error instanceof MetaAuthError &&
        error.code === "pin_required_for_registration"
      ) {
        document
          .getElementById("meta-wa-manual-pin-top")
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
        document.getElementById("meta-wa-manual-pin-top")?.focus();
      }
      toast.error(error.message, { duration: 12000 });
    },
  });
}
