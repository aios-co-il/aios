import { format } from "date-fns";
import { he } from "date-fns/locale";
import { Calendar } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { statusBadgeClass, statusLabel } from "./assignmentStatus";
import type { ClientAssignment } from "./useCampaignerProfile";

/** One client the campaigner works on, with role, allocation, dates and pay. */
export function AssignmentCard({
  assignment,
}: {
  assignment: ClientAssignment;
}) {
  const status = assignment.clients?.status || "";
  const payment = Number(assignment.campaigner_payment);
  return (
    <Card className="bg-muted/30">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <h4 className="font-medium">{assignment.clients?.name}</h4>
              <Badge className={statusBadgeClass(status)}>
                {statusLabel(status)}
              </Badge>
            </div>
            {assignment.clients?.agencies && (
              <p className="text-sm text-muted-foreground">
                {assignment.clients.agencies.name}
              </p>
            )}
            {assignment.role_on_account && (
              <LabeledLine label="תפקיד:" value={assignment.role_on_account} />
            )}
            {assignment.allocation_percent && (
              <LabeledLine
                label="אחוז הקצאה:"
                value={`${assignment.allocation_percent}%`}
              />
            )}
            <AssignmentDates
              start={assignment.start_date}
              end={assignment.end_date}
            />
            {assignment.notes && (
              <p className="text-sm text-muted-foreground italic">
                {assignment.notes}
              </p>
            )}
          </div>
          {assignment.campaigner_payment && payment > 0 && (
            <div className="text-right">
              <Badge variant="outline" className="text-base font-semibold">
                ₪{payment.toLocaleString()}
              </Badge>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/** A muted label followed by its value. */
function LabeledLine({ label, value }: { label: string; value: string }) {
  return (
    <p className="text-sm">
      <span className="text-muted-foreground">{label} </span>
      {value}
    </p>
  );
}

/** Start and end dates of the assignment, when set. */
function AssignmentDates({
  start,
  end,
}: {
  start: string | null;
  end: string | null;
}) {
  if (!start && !end) {
    return null;
  }
  return (
    <div className="flex items-center gap-4 text-sm text-muted-foreground">
      {start && <DateItem label="התחלה:" date={start} />}
      {end && <DateItem label="סיום:" date={end} />}
    </div>
  );
}

/** One labeled date as dd/MM/yyyy. */
function DateItem({ label, date }: { label: string; date: string }) {
  return (
    <div className="flex items-center gap-1">
      <Calendar className="h-3 w-3" />
      <span>
        {label} {format(new Date(date), "dd/MM/yyyy", { locale: he })}
      </span>
    </div>
  );
}
