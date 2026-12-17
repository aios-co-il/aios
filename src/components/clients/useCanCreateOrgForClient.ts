import { useUserRole } from "@/hooks/useUserRole";

/** Same roles as create-org-for-client edge auth (source-client.ts). */
export function useCanCreateOrgForClient(): boolean {
  const { isSuperAdmin, isOwner, isAgencyOwner, isTeamManager, isReady } =
    useUserRole();

  if (!isReady) {
    return false;
  }
  return isSuperAdmin || isOwner || isAgencyOwner || isTeamManager;
}
