import type { UserRole } from "@/hooks/useUserRole";
import { useTerminology } from "@/hooks/useTerminology";

/** The terminology key of each role's label, so organizations can rename roles. */
const roleTerminologyKeys: Record<UserRole, string> = {
  owner: "role_owner",
  team_manager: "role_team_manager",
  campaigner: "role_campaigner",
  sales_person: "role_sales_person",
  super_admin: "role_super_admin",
  seo: "role_seo",
};

/** Each role's label in the organization's terminology. */
export function useRoleLabels(): Record<UserRole, string> {
  const { t } = useTerminology();

  /** The role's label, or the role key when it has no terminology key. */
  function getRoleLabel(role: UserRole): string {
    const key = roleTerminologyKeys[role];
    return key ? t(key) : role;
  }

  return {
    owner: getRoleLabel("owner"),
    team_manager: getRoleLabel("team_manager"),
    campaigner: getRoleLabel("campaigner"),
    sales_person: getRoleLabel("sales_person"),
    super_admin: getRoleLabel("super_admin"),
    seo: getRoleLabel("seo"),
  };
}
