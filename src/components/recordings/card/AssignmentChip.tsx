import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { useTenantPath } from "@/hooks/useTenantPath";
import { leadDisplayName } from "@/lib/recordingAssignment";
import type { FeedRecording } from "./types";

interface AssignmentChipProps {
  rec: FeedRecording;
  campaignerNames: Array<string>;
  assignedAgencyName: string | null | undefined;
}

/** Who the recording belongs to: client or lead (linked), team, agency or none. */
export function AssignmentChip({
  rec,
  campaignerNames,
  assignedAgencyName,
}: AssignmentChipProps) {
  const { buildPath } = useTenantPath();
  if (rec.clients?.name && rec.client_id) {
    return (
      <Badge
        variant="secondary"
        className="text-[11px] max-w-[45%] truncate p-0"
      >
        <Link
          to={buildPath(`/clients?clientId=${rec.client_id}&tab=recordings`)}
          className="block truncate px-2.5 py-0.5"
          title="פתח בכרטיס הלקוח"
        >
          {rec.clients.name}
        </Link>
      </Badge>
    );
  }
  if (rec.clients?.name) {
    return (
      <Badge variant="secondary" className="text-[11px] max-w-[45%] truncate">
        {rec.clients.name}
      </Badge>
    );
  }
  if (rec.lead_id) {
    return (
      <Badge
        variant="secondary"
        className="text-[11px] max-w-[45%] truncate p-0"
      >
        <Link
          to={buildPath(`/leads?leadId=${rec.lead_id}`)}
          className="block truncate px-2.5 py-0.5"
          title="פתח את הליד"
        >
          ליד · {leadDisplayName(rec.leads)}
        </Link>
      </Badge>
    );
  }
  if (campaignerNames.length > 0) {
    return (
      <Badge
        variant="outline"
        className="text-[11px] max-w-[55%] truncate"
        title={campaignerNames.join(", ")}
      >
        פנימי · {campaignerNames.join(", ")}
      </Badge>
    );
  }
  if (assignedAgencyName || rec.agencies?.name) {
    return (
      <Badge variant="outline" className="text-[11px] max-w-[55%] truncate">
        סוכנות · {assignedAgencyName || rec.agencies?.name}
      </Badge>
    );
  }
  return <span className="text-[11px] text-muted-foreground">ללא שיוך</span>;
}
