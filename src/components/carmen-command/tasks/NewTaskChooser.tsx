import {
  Bot,
  CalendarClock,
  ChevronLeft,
  Code2,
  HeartPulse,
  Repeat,
  Target,
  type LucideIcon,
} from "lucide-react";

const NEW_KINDS: Array<{
  path: string;
  title: string;
  hint: string;
  icon: LucideIcon;
}> = [
  {
    path: "new/task",
    title: "משימה חד-פעמית",
    hint: "עכשיו או במועד מסוים",
    icon: Bot,
  },
  {
    path: "new/recurring",
    title: "משימה חוזרת",
    hint: "כל יום, ימי חול, שבועי, כל כמה דקות או cron",
    icon: Repeat,
  },
  {
    path: "new/template/pulse",
    title: "בדיקת דופק לקמפיינים",
    hint: "משימה חוזרת מוכנה — אפשר לשנות שעה, מבצע והנחיות",
    icon: HeartPulse,
  },
  {
    path: "new/template/weekly_report",
    title: "דוח ביצועים שבועי",
    hint: "משימה חוזרת מוכנה",
    icon: CalendarClock,
  },
  {
    path: "new/goal",
    title: "יעד",
    hint: "כרמן עובדת עליו בלולאה עד שהוא מושג",
    icon: Target,
  },
  {
    path: "new/dev",
    title: "משימת פיתוח",
    hint: "ל-Cursor או Claude, אחרי אישור",
    icon: Code2,
  },
];

/** The kinds of task to create, each opening its editor. */
export function NewTaskChooser({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  return (
    <nav className="flex flex-col gap-1" dir="rtl">
      {NEW_KINDS.map((k) => (
        <button
          key={k.path}
          type="button"
          onClick={() => onNavigate(k.path)}
          className="flex items-center gap-3 rounded-lg border border-transparent px-3 py-2.5 text-right hover:border-border hover:bg-muted"
        >
          <k.icon className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{k.title}</span>
            <span className="block text-xs text-muted-foreground">
              {k.hint}
            </span>
          </span>
          <ChevronLeft className="h-4 w-4 text-muted-foreground" />
        </button>
      ))}
    </nav>
  );
}
