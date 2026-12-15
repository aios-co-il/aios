import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Tables } from "@/integrations/supabase/types";

/** The super admin's list of every organization (SaaS tenant). */
export function TenantsTable({
  tenants,
}: {
  tenants: Array<Tables<"tenants">> | undefined;
}) {
  return (
    <Card>
      <div className="p-6">
        <h2 className="text-xl font-semibold mb-4">ניהול ארגונים (Tenants)</h2>
        <p className="text-sm text-muted-foreground mb-6">
          כל ארגון מייצג לקוח SaaS נפרד עם משתמשים ונתונים משלו
        </p>

        {!tenants || tenants.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            אין ארגונים במערכת. לחץ על "הוסף ארגון" כדי להתחיל.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">שם הארגון</TableHead>
                <TableHead className="text-right">סטטוס</TableHead>
                <TableHead className="text-right">איש קשר</TableHead>
                <TableHead className="text-right">תאריך יצירה</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenants.map((tenant) => (
                <TableRow key={tenant.id}>
                  <TableCell className="font-medium">{tenant.name}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        tenant.status === "active" ? "default" : "secondary"
                      }
                    >
                      {tenant.status === "active" ? "פעיל" : tenant.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{tenant.contact_name || "-"}</TableCell>
                  <TableCell>
                    {new Date(tenant.created_at).toLocaleDateString("he-IL")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </Card>
  );
}
