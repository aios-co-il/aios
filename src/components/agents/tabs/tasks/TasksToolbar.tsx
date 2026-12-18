import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ListTodo, Plus, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { useTenantPath } from "@/hooks/useTenantPath";
import { NewTaskDialog } from "./NewTaskDialog";

/** The tab header: count, status filter, full-view link, test reminder and new task. */
export function TasksToolbar({
  count,
  filter,
  onFilter,
  hideFullViewLink,
  onTestReminder,
  testPending,
  agentId,
  tenantId,
  onCreated,
}: {
  count: number;
  filter: string;
  onFilter: (value: string) => void;
  hideFullViewLink?: boolean;
  onTestReminder: () => void;
  testPending: boolean;
  agentId: string;
  tenantId: string | null;
  onCreated: () => void;
}) {
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <ListTodo className="h-5 w-5 text-primary" />
      <h3 className="font-semibold">משימות הסוכן</h3>
      <Badge variant="outline">{count}</Badge>
      <div className="flex-1" />
      <Select value={filter} onValueChange={onFilter}>
        <SelectTrigger className="w-36 h-8">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">הכל</SelectItem>
          <SelectItem value="pending">ממתינות</SelectItem>
          <SelectItem value="scheduled">מתוזמנות</SelectItem>
          <SelectItem value="running">רצות</SelectItem>
          <SelectItem value="completed">הושלמו</SelectItem>
          <SelectItem value="failed">נכשלו</SelectItem>
          <SelectItem value="recurring">חוזרות</SelectItem>
        </SelectContent>
      </Select>
      {!hideFullViewLink && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => navigate(buildPath("/agent-tasks"))}
        >
          תצוגה מלאה
        </Button>
      )}
      <Button
        size="sm"
        variant="outline"
        onClick={onTestReminder}
        disabled={testPending}
        title="בדיקה: יוצר תזכורת לעוד 2 דקות"
      >
        <Bell className="h-4 w-4 me-1" /> בדיקה (2 ד׳)
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button size="sm">
            <Plus className="h-4 w-4 me-1" /> משימה חדשה
          </Button>
        </DialogTrigger>
        <NewTaskDialog
          agentId={agentId}
          tenantId={tenantId}
          onCreated={() => {
            setOpen(false);
            onCreated();
          }}
        />
      </Dialog>
    </div>
  );
}
