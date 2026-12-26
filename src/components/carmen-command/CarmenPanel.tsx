import { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useCarmenIdentity } from "@/hooks/useCarmenIdentity";
import { ActivateAgentCard } from "./panel/activate-agent/ActivateAgentCard";
import { PanelMenu } from "./panel/PanelMenu";
import {
  panelTitle,
  parentPath,
  parsePath,
  settingsSectionOf,
} from "./panel/panelPath";
import { SettingsBody } from "./panel/SettingsBody";
import { TaskBody } from "./panel/TaskBody";
import { useCarmenAgent } from "./panel/useCarmenAgent";

/**
 * Carmen's single right-side panel. Everything Carmen — tasks and settings —
 * opens here, driven by `?panel=<path>`, so nothing navigates away from her
 * screen. Paths:
 *   ""                         root menu
 *   tasks | tasks:<filter>     unified tasks list
 *   task/<source>/<id>         edit one task (agent_tasks|goals|dev_tasks|cron_job|automation)
 *   task/heartbeat             heartbeat + campaign pulse settings
 *   new | new/<kind>           create (task|recurring|goal|dev|template/<key>)
 *   settings/<section>[/<id>]  one settings section (optionally drilled in)
 */
export function CarmenPanel({
  open,
  path,
  onNavigate,
  onClose,
  tenantId,
}: {
  open: boolean;
  path: string;
  onNavigate: (path: string) => void;
  onClose: () => void;
  tenantId: string | null;
}) {
  const { name: assistantName } = useCarmenIdentity();
  const { data: agent, isLoading, isError } = useCarmenAgent(tenantId);
  const { head, parts } = useMemo(() => parsePath(path), [path]);
  const backTo = parentPath(path);
  const settingsSection = settingsSectionOf(path);
  const wide =
    head === "settings" &&
    settingsSection === "whatsapp" &&
    parts[2] === "meta_whatsapp";

  function body() {
    if (head.startsWith("tasks") || head === "task" || head === "new") {
      return (
        <TaskBody
          head={head}
          parts={parts}
          tenantId={tenantId}
          onNavigate={onNavigate}
        />
      );
    }
    if (head === "settings") {
      if (isLoading) {
        return <p className="text-sm text-muted-foreground">טוען…</p>;
      }
      if (isError && !agent) {
        return (
          <p className="text-sm text-muted-foreground">
            טעינת ההגדרות של {assistantName} נכשלה. רעננו את הדף ונסו שוב.
          </p>
        );
      }
      if (!agent) {
        return tenantId ? <ActivateAgentCard tenantId={tenantId} /> : null;
      }
      return (
        <SettingsBody
          agent={agent}
          settingsSection={settingsSection}
          parts={parts}
          tenantId={tenantId}
          onNavigate={onNavigate}
        />
      );
    }
    return <PanelMenu onNavigate={onNavigate} />;
  }

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        dir="rtl"
        className={`flex w-full flex-col gap-0 p-0 [&>button]:left-4 [&>button]:right-auto ${
          wide ? "sm:max-w-4xl" : "sm:max-w-2xl"
        }`}
      >
        <SheetHeader className="border-b p-4 pe-12 text-right sm:text-right">
          <div className="flex items-center gap-1">
            {backTo !== null && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0"
                onClick={() => onNavigate(backTo)}
                aria-label="חזרה"
              >
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
            <SheetTitle className="truncate">
              {panelTitle(path, assistantName)}
            </SheetTitle>
          </div>
          <SheetDescription className="sr-only">
            המשימות וההגדרות של {assistantName} במקום אחד
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">{body()}</div>
      </SheetContent>
    </Sheet>
  );
}
