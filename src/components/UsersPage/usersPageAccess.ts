/** The notice shown instead of the page, when the viewer may not manage these users. */
export interface UsersPageBlock {
  title: string;
  message: string;
}

/**
 * Only owners and super admins manage users, and a super admin is kept out
 * when the organization's owner turned super-admin access off.
 */
export function usersPageBlock({
  isOwner,
  isSuperAdmin,
  allowSuperAdminAccess,
  canManageSuperAdminAccess,
}: {
  isOwner: boolean;
  isSuperAdmin: boolean;
  allowSuperAdminAccess: boolean | undefined;
  canManageSuperAdminAccess: boolean | undefined;
}): UsersPageBlock | null {
  if (!isOwner && !isSuperAdmin) {
    return {
      title: "אין הרשאה",
      message: "רק בעלים ומנהלי סוכנות יכולים לגשת לדף זה",
    };
  }
  if (
    isSuperAdmin &&
    allowSuperAdminAccess === false &&
    !canManageSuperAdminAccess
  ) {
    return {
      title: "הגישה נחסמה",
      message: "בעלים חסם גישת Super Admin לארגון זה. בחר ארגון אחר מהרשימה.",
    };
  }
  return null;
}
