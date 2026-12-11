import { Building2, UserRound, Users } from "lucide-react";
import { EntityAssignmentDialog } from "@/components/shared/EntityAssignmentDialog";
import { currentAssignment } from "./recordingFacts";
import type { RecordingCardProps } from "./types";

type AssignmentDialogProps = Pick<
  RecordingCardProps,
  "rec" | "clients" | "campaigners" | "agencies" | "onAssignTarget"
> & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Assign the recording to one client, several team members, or one agency. */
export function RecordingAssignmentDialog({
  rec,
  clients,
  campaigners,
  agencies,
  onAssignTarget,
  open,
  onOpenChange,
}: AssignmentDialogProps) {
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
      onSave={(selection) => onAssignTarget(rec, selection)}
    />
  );
}
