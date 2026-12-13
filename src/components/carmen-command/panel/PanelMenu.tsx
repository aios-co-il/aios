import {
  ChevronLeft,
  HeartPulse,
  ListTodo,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { SETTINGS_SECTIONS } from "./settingsSectionList";

/** The panel's root menu: tasks first, then every setting. */
export function PanelMenu({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1 px-3 text-xs font-medium text-muted-foreground">
          משימות
        </p>
        <MenuItem
          label="כל המשימות"
          hint="חד-פעמיות, חוזרות, יעדים, פיתוח ומשימות מערכת"
          icon={ListTodo}
          onClick={() => onNavigate("tasks")}
        />
        <MenuItem
          label="דופק ובדיקות דופק"
          hint="Heartbeat, שעות פעילות ובדיקת דופק לקמפיינים"
          icon={HeartPulse}
          onClick={() => onNavigate("task/heartbeat")}
        />
        <MenuItem
          label="משימה חדשה"
          icon={Sparkles}
          onClick={() => onNavigate("new")}
        />
      </div>
      <div>
        <p className="mb-1 px-3 text-xs font-medium text-muted-foreground">
          הגדרות
        </p>
        {SETTINGS_SECTIONS.map((s) => (
          <MenuItem
            key={s.value}
            label={s.label}
            hint={s.hint}
            icon={s.icon}
            onClick={() => onNavigate(`settings/${s.value}`)}
          />
        ))}
      </div>
    </div>
  );
}

/** One menu row: icon, label, optional hint and a chevron. */
function MenuItem({
  label,
  hint,
  icon: Icon,
  onClick,
}: {
  label: string;
  hint?: string;
  icon: LucideIcon;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg border border-transparent px-3 py-2.5 text-right hover:border-border hover:bg-muted"
    >
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{label}</span>
        {hint && (
          <span className="block text-xs text-muted-foreground">{hint}</span>
        )}
      </span>
      <ChevronLeft className="h-4 w-4 text-muted-foreground" />
    </button>
  );
}
