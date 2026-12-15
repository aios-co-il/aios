import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAgency } from "@/contexts/AgencyContext";
import { useViewAs } from "@/contexts/ViewAsContext";
import { useTenantPath } from "@/hooks/useTenantPath";
import type { ManagedUser } from "./userListTypes";

/** Super admins preview any user; owners keep the legacy sales-person preview only. */
export function useStartViewAs() {
  const { setViewAs } = useViewAs();
  const { setSelectedAgency } = useAgency();
  const { buildPath } = useTenantPath();
  const navigate = useNavigate();

  return function startViewAs(user: ManagedUser) {
    const name = user.full_name || user.email;
    setViewAs(user.id, user.sales_person_id || null, name);
    setSelectedAgency("all");
    toast.success(`עובר למצב צפייה בתור ${name}`);
    navigate(
      buildPath(
        user.sales_person_id && !user.campaigner_id ? "leads" : "clients",
      ),
    );
  };
}
