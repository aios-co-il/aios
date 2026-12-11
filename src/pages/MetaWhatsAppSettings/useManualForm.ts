import { useState } from "react";
import type { MetaAsset } from "./types";

/** The manual Access Token + PIN card's fields, found assets and selection. */
export function useManualForm() {
  // Manual System User path is the reliable onboarding for Pending Cloud API
  // numbers; keep it open so the registration PIN is never buried.
  const [showManual, setShowManual] = useState(true);
  const [manualToken, setManualToken] = useState("");
  const [manualPin, setManualPin] = useState("");
  const [manualWabaId, setManualWabaId] = useState("");
  const [manualBusinessId, setManualBusinessId] = useState("");
  const [assets, setAssets] = useState<Array<MetaAsset> | null>(null);
  const [metaAppId, setMetaAppId] = useState("");
  const [selectedPhones, setSelectedPhones] = useState<Array<string>>([]);
  const [discovery, setDiscovery] = useState<unknown>(null);
  const [discoveryLimited, setDiscoveryLimited] = useState(false);
  return {
    showManual,
    setShowManual,
    manualToken,
    setManualToken,
    manualPin,
    setManualPin,
    manualWabaId,
    setManualWabaId,
    manualBusinessId,
    setManualBusinessId,
    assets,
    setAssets,
    metaAppId,
    setMetaAppId,
    selectedPhones,
    setSelectedPhones,
    discovery,
    setDiscovery,
    discoveryLimited,
    setDiscoveryLimited,
  };
}

/** The manual card's state as one value. */
export type ManualForm = ReturnType<typeof useManualForm>;
