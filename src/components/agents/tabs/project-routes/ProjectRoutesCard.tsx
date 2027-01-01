import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { GroupConnection } from "./GroupConnection";
import { ProjectRouteEditor } from "./ProjectRouteEditor";
import { ProjectRoutesEngine } from "./ProjectRoutesEngine";
import { ProjectRoutesOwnerGrok } from "./ProjectRoutesOwnerGrok";
import { showWriteFailure } from "./showWriteFailure";
import {
  useProjectRouteMutations,
  useProjectRoutes,
  type ProjectRouteRow,
} from "./useProjectRoutes";

/**
 * Carmen settings → פרויקטי Claude (aios#1624): the super admin's own Claude projects that
 * Carmen reaches by a trigger word ("PA ...") or her contact_project tool. Each super admin
 * sees and edits only their own rows; a message is routed only from their own sign-in or a
 * listed phone.
 */
export function ProjectRoutesCard({ tenantId }: { tenantId: string }) {
  const routes = useProjectRoutes(tenantId);
  const { setActive, remove } = useProjectRouteMutations(tenantId);
  // null = closed, "new" = adding, otherwise the route being edited.
  const [editing, setEditing] = useState<ProjectRouteRow | "new" | null>(null);

  return (
    <Card dir="rtl">
      <CardHeader>
        <CardTitle className="text-base">פרויקטי Claude</CardTitle>
        <CardDescription>
          הודעה שמתחילה במילת ההפעלה נשלחת ישר לפרויקט, וכרמן יכולה להעביר אליו
          גם משפה חופשית. התשובה חוזרת לאותה שיחה. רק ההודעות שלך, מהאפליקציה או
          מהטלפונים שברשימה, מנותבות.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <ProjectRoutesEngine tenantId={tenantId} routes={routes.data ?? []} />
        <ProjectRoutesOwnerGrok tenantId={tenantId} />
        <GroupConnection tenantId={tenantId} />
        {(routes.data ?? []).map((route) => (
          <div
            key={route.id}
            className="flex items-center justify-between gap-2 rounded border p-2"
          >
            <div className="min-w-0">
              <div className="font-medium">
                [{route.label}]{" "}
                <span className="text-sm text-muted-foreground">
                  מילה: {route.trigger_word}
                  {route.allowed_groups.length > 0 &&
                    ` · קבוצות: ${route.allowed_groups.length}`}
                </span>
              </div>
              <div className="truncate text-xs text-muted-foreground" dir="ltr">
                {route.cloud_session_id}
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Switch
                checked={route.active}
                disabled={setActive.isPending}
                aria-label={`הפעלת ${route.label}`}
                onCheckedChange={(active) =>
                  setActive.mutate(
                    { id: route.id, active },
                    { onError: showWriteFailure },
                  )
                }
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setEditing(route)}
              >
                עריכה
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={remove.isPending}
                onClick={() => {
                  if (confirm(`להסיר את ${route.label}?`)) {
                    remove.mutate(route.id, { onError: showWriteFailure });
                  }
                }}
              >
                הסרה
              </Button>
            </div>
          </div>
        ))}
        {editing ? (
          <ProjectRouteEditor
            key={editing === "new" ? "new" : editing.id}
            tenantId={tenantId}
            route={editing === "new" ? null : editing}
            onDone={() => setEditing(null)}
          />
        ) : (
          <Button size="sm" onClick={() => setEditing("new")}>
            הוספת פרויקט
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
