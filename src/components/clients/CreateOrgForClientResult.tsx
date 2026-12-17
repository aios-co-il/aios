import { AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface OrgCreatedResult {
  tenant: { id: string; name: string; slug: string };
  owner_status: "existing_user" | "invited" | "no_email";
  invited_email?: string;
  invitation_url?: string;
  copied_client_id?: string | null;
  shared: {
    integrations: number;
    pages: number;
    sites: number;
    tables: number;
    automations: number;
  };
  warnings: Array<string>;
}

export function CreateOrgForClientResult({
  result,
}: {
  result: OrgCreatedResult;
}) {
  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-start gap-2 text-brand-accent-700 dark:text-brand-accent-400">
        <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
        <div>
          <p className="font-medium">הארגון נוצר בהצלחה</p>
          <p className="text-muted-foreground">{result.tenant.name}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="חיבורים" value={result.shared.integrations} />
        <Stat label="עמודים" value={result.shared.pages} />
        <Stat label="אתרי WP" value={result.shared.sites} />
        <Stat label="טבלאות" value={result.shared.tables} />
        <Stat label="אוטומציות" value={result.shared.automations} />
      </div>

      <p className="text-muted-foreground">
        {result.owner_status === "existing_user" &&
          "Owner נוסף — משתמש קיים במערכת."}
        {result.owner_status === "invited" &&
          `הזמנה נשלחה ל-${result.invited_email}.`}
        {result.invitation_url && (
          <span className="block mt-2 break-all text-xs">
            קישור הזמנה: {result.invitation_url}
          </span>
        )}
        {result.owner_status === "no_email" &&
          "לא נמצא אימייל לאיש קשר — יש להזמין owner ידנית."}
        {result.copied_client_id && " כרטיס לקוח הועתק לארגון החדש."}
      </p>

      {result.warnings.length > 0 && (
        <div className="rounded-md border border-brand-highlight/60 bg-surface-status-yellow p-2 space-y-1">
          <p className="flex items-center gap-1 font-medium text-status-foreground text-xs">
            <AlertCircle className="h-3.5 w-3.5 text-status-progress" />
            הערות
          </p>
          {result.warnings.map((w, i) => (
            <p key={i} className="text-xs text-status-foreground">
              {w}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div
      className={cn(
        "rounded-md border p-2",
        value > 0
          ? "bg-surface-status-green border-brand-accent/30"
          : "bg-surface-inset",
      )}
    >
      <p className="text-lg font-bold">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
