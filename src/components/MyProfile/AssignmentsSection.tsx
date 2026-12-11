import { AssignmentCard } from "./AssignmentCard";
import { currentAssignments, totalPayment } from "./assignmentStatus";
import { ExpandToggle } from "./ExpandToggle";
import type { ClientAssignment } from "./useCampaignerProfile";

type Props = {
  assignments: Array<ClientAssignment> | undefined;
  isOpen: boolean;
  onToggle: () => void;
};

/** A campaigner's current clients and total pay, opened on demand. */
export function AssignmentsSection({ assignments, isOpen, onToggle }: Props) {
  const current = currentAssignments(assignments);
  const total = totalPayment(current);
  return (
    <div className="space-y-3">
      <ExpandToggle
        title={`לקוחות משויכים (${current.length})`}
        isOpen={isOpen}
        onToggle={onToggle}
      />
      {total > 0 && (
        <div className="flex items-center gap-2 text-primary font-semibold">
          <span>סה"כ תשלום: ₪{total.toLocaleString()}</span>
        </div>
      )}
      {isOpen && current.length > 0 && (
        <div className="space-y-3">
          {current.map((assignment) => (
            <AssignmentCard key={assignment.id} assignment={assignment} />
          ))}
        </div>
      )}
      {isOpen && (!assignments || assignments.length === 0) && (
        <p className="text-sm text-muted-foreground">אין לקוחות משויכים</p>
      )}
    </div>
  );
}
