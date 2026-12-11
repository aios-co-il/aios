import { Badge } from "@/components/ui/badge";
import type { ProfileAgency } from "./profileAgencies";

/** The person's agencies as badges; nothing when there are none. */
export function ProfileAgencyBadges({
  agencies,
}: {
  agencies: Array<ProfileAgency> | undefined;
}) {
  if (!agencies || agencies.length === 0) {
    return null;
  }
  return (
    <div className="space-y-3">
      <h3 className="font-semibold text-lg">סוכנויות</h3>
      <div className="flex flex-wrap gap-2">
        {agencies.map((agency) => (
          <Badge key={agency.id} variant="outline">
            {agency.name}
          </Badge>
        ))}
      </div>
    </div>
  );
}
