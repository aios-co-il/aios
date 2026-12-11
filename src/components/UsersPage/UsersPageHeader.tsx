import type { ReactNode } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { SuperAdminAccessCard } from "./SuperAdminAccessCard";
import type { useSuperAdminAccess } from "./useSuperAdminAccess";

/** The page title, who it lists, the super-admin switch and the page's action buttons. */
export function UsersPageHeader({
  tenantName,
  isSuperAdmin,
  superAdminAccess,
  actions,
}: {
  tenantName: string | undefined;
  isSuperAdmin: boolean;
  superAdminAccess: ReturnType<typeof useSuperAdminAccess>;
  actions: ReactNode;
}) {
  const isMobile = useIsMobile();

  return (
    <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-4">
      <div className="flex-1">
        <h1 className="text-2xl md:text-3xl font-bold">
          ניהול משתמשים
          {tenantName ? ` — ${tenantName}` : ""}
        </h1>
        <p className="text-xs md:text-sm text-muted-foreground mt-1">
          {isSuperAdmin
            ? "ניהול ארגונים ומשתמשים במערכת SaaS"
            : isMobile
              ? `רק משתמשים רשומים ב-${tenantName || "ארגון שלך"}`
              : `ניהול גישות והרשאות — רק משתמשים ששייכים ל"${tenantName || "ארגון שלך"}". צוות מסוכנות משותפות מופיע בלקוחות/משימות, לא כאן.`}
        </p>
        {superAdminAccess.canManageSuperAdminAccess && (
          <SuperAdminAccessCard
            allowAccess={superAdminAccess.allowSuperAdminAccess}
            onChange={superAdminAccess.setSuperAdminAccess}
          />
        )}
      </div>
      <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto md:flex-shrink-0">
        {actions}
      </div>
    </div>
  );
}
