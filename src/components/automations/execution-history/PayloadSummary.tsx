import { Badge } from "@/components/ui/badge";
import type { RunPayload } from "./types";

/** Who and what the run was sent for. */
export function PayloadSummary({ payload }: { payload: RunPayload }) {
  return (
    <div className="rounded-md bg-muted/50 p-2">
      <p className="text-xs font-medium text-muted-foreground mb-1">
        נתונים שנשלחו:
      </p>
      <div className="flex flex-wrap gap-1">
        {payload.contact_name && (
          <Badge variant="outline" className="text-[10px]">
            {payload.contact_name}
          </Badge>
        )}
        {payload.company_name && (
          <Badge variant="outline" className="text-[10px]">
            {payload.company_name}
          </Badge>
        )}
        {payload.phone && (
          <Badge variant="outline" className="text-[10px]" dir="ltr">
            {payload.phone}
          </Badge>
        )}
        {payload.lead_id && (
          <Badge variant="secondary" className="text-[10px]">
            ליד
          </Badge>
        )}
        {payload.test && (
          <Badge variant="secondary" className="text-[10px]">
            טסט
          </Badge>
        )}
      </div>
    </div>
  );
}
