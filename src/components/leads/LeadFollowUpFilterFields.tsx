import { Checkbox } from "@/components/ui/checkbox";

/**
 * The checkbox choices of the leads filter: follow-up due today, overdue, or
 * both, and whether leads marked not relevant show too.
 */
export function LeadFollowUpFilterFields({
  today,
  overdue,
  showNotRelevant,
  onChange,
}: {
  today: boolean;
  overdue: boolean;
  showNotRelevant: boolean;
  onChange: (change: {
    followUpToday?: boolean;
    followUpOverdue?: boolean;
    showNotRelevant?: boolean;
  }) => void;
}) {
  return (
    <div className="space-y-2">
      <LeadFilterOption
        checked={today}
        onCheckedChange={(checked) => onChange({ followUpToday: checked })}
        title="לידים לחזרה היום"
        hint="הצג רק לידים עם תאריך חזרה להיום"
      />
      <LeadFilterOption
        checked={overdue}
        onCheckedChange={(checked) => onChange({ followUpOverdue: checked })}
        title="לידים באיחור"
        hint="הצג לידים שתאריך החזרה שלהם עבר"
      />
      <LeadFilterOption
        checked={showNotRelevant}
        onCheckedChange={(checked) => onChange({ showNotRelevant: checked })}
        title="הצג גם לידים לא רלוונטיים"
        hint="ליד שסומן לא רלוונטי מוסתר כברירת מחדל"
      />
    </div>
  );
}

/** One checkbox row of the leads filter, with a title and a short explanation. */
function LeadFilterOption({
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
