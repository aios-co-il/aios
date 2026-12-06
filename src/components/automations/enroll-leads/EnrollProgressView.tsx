import { Progress } from "@/components/ui/progress";

import type { EnrollProgress } from "./useEnrollLeads";

/** Progress while the leads are enrolled, then how each one ended. */
export function EnrollProgressView({ progress }: { progress: EnrollProgress }) {
  const finished = progress.done === progress.total;

  return (
    <div className="space-y-3 text-sm">
      <Progress value={(progress.done / progress.total) * 100} />
      <p>
        {finished
          ? "הסתיים."
          : `מכניס לידים... ${progress.done} מתוך ${progress.total}. לא לסגור את החלון.`}
      </p>
      <ul className="space-y-1">
        <li>{`נכנסו לפלואו: ${progress.ran}`}</li>
        <li>{`דולגו (לא מתאימים לטריגר): ${progress.skipped}`}</li>
        {progress.failed > 0 && (
          <li className="text-destructive">{`נכשלו: ${progress.failed}`}</li>
        )}
      </ul>
    </div>
  );
}
