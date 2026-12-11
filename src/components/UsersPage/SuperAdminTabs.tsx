import type { ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Tables } from "@/integrations/supabase/types";
import { TenantsTable } from "./TenantsTable";

/** A super admin switches between this organization's members and every organization. */
export function SuperAdminTabs({
  members,
  tenants,
}: {
  members: ReactNode;
  tenants: Array<Tables<"tenants">> | undefined;
}) {
  return (
    <Tabs defaultValue="users" dir="rtl">
      <TabsList className="grid w-full grid-cols-2 h-auto">
        <TabsTrigger value="users" className="text-xs md:text-sm py-2">
          ניהול משתמשים
        </TabsTrigger>
        <TabsTrigger value="tenants" className="text-xs md:text-sm py-2">
          ניהול ארגונים (SaaS)
        </TabsTrigger>
      </TabsList>
      <TabsContent value="users" className="mt-4 md:mt-6">
        {members}
      </TabsContent>
      <TabsContent value="tenants" className="mt-6">
        <TenantsTable tenants={tenants} />
      </TabsContent>
    </Tabs>
  );
}
