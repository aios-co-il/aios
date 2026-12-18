import { needsCloudRegistration } from "./metaAuth";
import { useConnectManual } from "./useConnectManual";
import { useLoadAssets } from "./useLoadAssets";
import { useManualForm } from "./useManualForm";

/** Everything the manual Access Token + PIN card shows and does. */
export function useManualConnect(tenantId: string | null | undefined) {
  const form = useManualForm();
  const { assets, selectedPhones } = form;
  const loadAssetsMutation = useLoadAssets(tenantId, form);
  const selectedPhonesNeedPin = Boolean(
    assets &&
    selectedPhones.some((value) => {
      const [, phoneNumberId] = value.split("::");
      const phone = assets
        .flatMap((account) => account.phone_numbers)
        .find((entry) => entry.id === phoneNumberId);
      return phone ? needsCloudRegistration(phone) : false;
    }),
  );
  const connectManualMutation = useConnectManual(
    tenantId,
    form,
    selectedPhonesNeedPin,
  );
  return {
    ...form,
    selectedPhonesNeedPin,
    loadAssetsMutation,
    connectManualMutation,
  };
}

/** The manual card's state and actions as one value. */
export type ManualConnect = ReturnType<typeof useManualConnect>;
