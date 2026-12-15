import { useEffect, useState } from "react";
import type { UserRole } from "@/hooks/useUserRole";
import { roleDefaultModules } from "./roleDefaultModules";

/** Modules a new campaigner gets before anything is changed. */
const CAMPAIGNER_DEFAULT_MODULES = [
  "dashboard",
  "clients",
  "tasks",
  "chat",
  "time_tracking",
];

/** The invite dialog's open state and fields; it opens on the current organization. */
export function useInviteForm(tenantId: string | null | undefined) {
  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<UserRole>("campaigner");
  const [agencyIds, setAgencyIds] = useState<Array<string>>([]);
  const [clientIds, setClientIds] = useState<Array<string>>([]);
  const [modules, setModules] = useState<Array<string>>(
    CAMPAIGNER_DEFAULT_MODULES,
  );
  const [campaignerId, setCampaignerId] = useState("");
  const [salesPersonId, setSalesPersonId] = useState("");
  const [tenantIds, setTenantIds] = useState<Array<string>>([]);

  useEffect(() => {
    if (isOpen && tenantId) {
      setTenantIds([tenantId]);
    }
  }, [isOpen, tenantId]);

  /** A new role clears the links and resets the modules to the role's defaults. */
  function changeRole(newRole: UserRole) {
    setRole(newRole);
    setAgencyIds([]);
    setClientIds([]);
    setCampaignerId("");
    setSalesPersonId("");
    setModules(roleDefaultModules(newRole));
  }

  /** Closes the dialog and clears it after a sent invitation. */
  function closeAndReset() {
    setIsOpen(false);
    setEmail("");
    setFullName("");
    setRole("campaigner");
    setAgencyIds([]);
    setClientIds([]);
    setModules(CAMPAIGNER_DEFAULT_MODULES);
    setCampaignerId("");
    setSalesPersonId("");
    if (tenantId) {
      setTenantIds([tenantId]);
    }
  }

  return {
    isOpen,
    setIsOpen,
    email,
    setEmail,
    fullName,
    setFullName,
    role,
    changeRole,
    agencyIds,
    setAgencyIds,
    clientIds,
    setClientIds,
    modules,
    setModules,
    campaignerId,
    setCampaignerId,
    salesPersonId,
    setSalesPersonId,
    tenantIds,
    setTenantIds,
    closeAndReset,
  };
}

/** The invite form as the dialog's fields read and change it. */
export type InviteForm = ReturnType<typeof useInviteForm>;
