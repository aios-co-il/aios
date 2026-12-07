import { Checkbox } from "@/components/ui/checkbox";

/** The follow-up choices of the leads filter: due today, overdue, or both. */
export function LeadFollowUpFilterFields({
  today,
  overdue,
  onChange,
}: {
  today: boolean;
  overdue: boolean;
  onChange: (change: {
    followUpToday?: boolean;
    followUpOverdue?: boolean;
  }) => void;
}) {
  return (
    <div className="space-y-2">
      <FollowUpOption
        checked={today}
        onCheckedChange={(checked) => onChange({ followUpToday: checked })}
        title="לידים לחזרה היום"
        hint="הצג רק לידים עם תאריך חזרה להיום"
      />
      <FollowUpOption
        checked={overdue}
        onCheckedChange={(checked) => onChange({ followUpOverdue: checked })}
        title="לידים באיחור"
        hint="הצג לידים שתאריך החזרה שלהם עבר"
      />
    </div>
  );
}

/** One checkbox row with a title and a short explanation. */
function FollowUpOption({
  checked,
  onCheckedChange,
  title,
  hint,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  title: string;
  hint: string;
}) {
  return (
    <label className="flex items-center gap-3 p-3 rounded-lg border cursor-pointer hover:bg-accent/50 transition-colors">
      <Checkbox
        checked={checked}
        onCheckedChange={(value) => onCheckedChange(value === true)}
      />
      <div className="flex flex-col">
        <span className="font-medium">{title}</span>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </div>
    </label>
  );
}
