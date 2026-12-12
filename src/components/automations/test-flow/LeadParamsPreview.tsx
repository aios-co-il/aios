import { parseFacebookParamsFromNotes } from "./leadNotes";
import type { TestLead } from "./types";

type Param = { key: string; value: string };

const SYSTEM_FIELDS = [
  "contact_name",
  "company_name",
  "phone",
  "email",
  "source",
] as const;

/** The lead's own fields the test passes, in a fixed order. */
function systemParams(lead: TestLead): Array<Param> {
  return SYSTEM_FIELDS.flatMap((key) => {
    const value = lead[key];
    return value ? [{ key, value }] : [];
  });
}

function ParamRow({ param, className }: { param: Param; className: string }) {
  return (
    <div className={className}>
      <span className="font-mono font-medium">{`{{${param.key}}}`}</span>
      <span className="text-muted-foreground">→</span>
      <span>{param.value}</span>
    </div>
  );
}

/** The {{variables}} one selected lead fills: fb_ fields, then system fields. */
export function LeadParamsPreview({ lead }: { lead: TestLead }) {
  const fbParams = parseFacebookParamsFromNotes(lead.notes);
  const sysParams = systemParams(lead);
  return (
    <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
      <p className="text-sm font-medium flex items-center gap-1.5">
        📋 פרמטרים שימשכו לטסט:
      </p>
      {fbParams.length > 0 ? (
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground font-medium">
            שדות פייסבוק:
          </p>
          {fbParams.map((p, i) => (
            <ParamRow
              key={i}
              param={p}
              className="flex items-center gap-2 text-xs bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 rounded px-2 py-1"
            />
          ))}
        </div>
      ) : (
        <div className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 rounded px-2 py-1.5">
          ⚠️ לא נמצאו שדות fb_ בהערות הליד. משתני פייסבוק לא יוחלפו.
        </div>
      )}
      {sysParams.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground font-medium">
            שדות מערכת:
          </p>
          {sysParams.map((p, i) => (
            <ParamRow
              key={i}
              param={p}
              className="flex items-center gap-2 text-xs bg-muted/50 rounded px-2 py-1"
            />
          ))}
        </div>
      )}
    </div>
  );
}
