import { useState } from "react";
import { Building2, Target, UserRound, Users } from "lucide-react";
import { EntityAssignmentDialog } from "@/components/shared/EntityAssignmentDialog";
import { useAssignableLeads } from "@/hooks/useAssignableLeads";
import { leadDisplayName } from "@/lib/recordingAssignment";
import { currentAssignment } from "./recordingFacts";
import type { RecordingCardProps } from "./types";

type AssignmentDialogProps = Pick<
  RecordingCardProps,
  "rec" | "clients" | "campaigners" | "agencies" | "onAssignTarget"
> & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Assign the recording to one client or lead, several team members, or one agency. */
export function RecordingAssignmentDialog({
  rec,
  clients,
  campaigners,
  agencies,
  onAssignTarget,
  open,
  onOpenChange,
}: AssignmentDialogProps) {
  const [search, setSearch] = useState("");
  const leads = useAssignableLeads(search, open);
  return (
    <EntityAssignmentDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`שיוך הקלטה — ${rec.meeting_topic || "ללא נושא"}`}
      currentSelection={currentAssignment(rec)}
      groups={[
        {
          type: "client",
          label: "לקוחות",
          icon: UserRound,
          options: clients.map((client) => ({
            id: client.id,
            label: client.name,
            description: agencies.find(
              (agency) => agency.id === client.agency_id,
            )?.name,
          })),
          emptyLabel: "לא נמצאו לקוחות",
        },
        {
          type: "lead",
          label: "לידים",
          icon: Target,
          options: (leads.data ?? []).map((lead) => {
            const label = leadDisplayName(lead);
            const company = lead.company_name?.trim();
            return {
              id: lead.id,
              label,
              description: company && company !== label ? company : lead.phone,
            };
          }),
          loading: leads.isFetching,
          emptyLabel: leads.isError ? "טעינת הלידים נכשלה" : "לא נמצאו לידים",
        },
        {
          type: "team",
          label: "אנשי צוות",
          icon: Users,
          multiple: true,
          options: campaigners.map((campaigner) => ({
            id: campaigner.id,
            label: campaigner.full_name,
            description: campaigner.email,
          })),
          emptyLabel: "לא נמצאו אנשי צוות",
        },
        {
          type: "agency",
          label: "סוכנויות",
          icon: Building2,
          options: agencies.map((agency) => ({
            id: agency.id,
            label: agency.name,
          })),
          emptyLabel: "לא נמצאו סוכנויות",
        },
      ]}
      onSearchChange={setSearch}
      onSave={(selection) => onAssignTarget(rec, selection)}
    />
  );
}
