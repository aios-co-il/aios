import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  draftOfForm,
  EMPTY_PROJECT_ROUTE_FORM,
  formOfRoute,
  type ProjectRouteForm,
  type ProjectRouteTextField,
} from "./projectRouteForm";
import { ProjectRouteGroups } from "./ProjectRouteGroups";
import { showWriteFailure } from "./showWriteFailure";
import { RouteEditorGrokFields } from "./RouteEditorGrokFields";
import { useRouteEditorGrok } from "./useRouteEditorGrok";
import {
  useProjectRouteMutations,
  type ProjectRouteRow,
} from "./useProjectRoutes";

const FIELDS: Array<{
  key: ProjectRouteTextField;
  label: string;
  placeholder: string;
  ltr?: boolean;
}> = [
  { key: "trigger_word", label: "מילת הפעלה", placeholder: "PA" },
  { key: "label", label: "תווית לתשובות", placeholder: "PA" },
  { key: "emoji", label: "סמל בתחילת כל תשובה", placeholder: "🧭" },
  {
    key: "aliases",
    label: "שמות נוספים (בפסיקים)",
    placeholder: "העוזר האישי",
  },
  {
    key: "description",
    label: "מה הפרויקט עושה",
    placeholder: "מייל, יומן, דרייב ותיאום בין פרויקטים",
  },
  {
    key: "cloud_session_id",
    label: "מזהה סשן הרכזת",
    placeholder: "session_… או cse_…",
    ltr: true,
  },
  {
    key: "claude_project_id",
    label: "מזהה הפרויקט: רכזת חדשה בפרויקט מקבלת את הניתוב לבד",
    placeholder: "chan_… או קישור לפרויקט",
    ltr: true,
  },
  {
    key: "allowed_phones",
    label: "טלפונים מורשים בוואטסאפ (בפסיקים)",
    placeholder: "0521234567",
    ltr: true,
  },
];

/** Adds a route or edits one; the save is refused by RLS for anyone but a super admin. */
export function ProjectRouteEditor({
  tenantId,
  route,
  onDone,
}: {
  tenantId: string;
  route: ProjectRouteRow | null;
  onDone: () => void;
}) {
  const { save } = useProjectRouteMutations(tenantId);
  const grokState = useRouteEditorGrok(tenantId, route);
  const [form, setForm] = useState<ProjectRouteForm>(
    route ? formOfRoute(route) : EMPTY_PROJECT_ROUTE_FORM,
  );

  /** Saves the form, or says why it cannot be saved. */
  function submit() {
    const result = draftOfForm(form);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    save.mutate(
      { id: route?.id ?? null, draft: result.draft },
      {
        onSuccess: async () => {
          try {
            await grokState.saveIfDirty();
            toast.success("נשמר");
            onDone();
          } catch (e) {
            showWriteFailure(e as Error);
          }
        },
        onError: showWriteFailure,
      },
    );
  }

  return (
    <div className="space-y-2 rounded border p-3">
      {FIELDS.map((field) => (
        <div key={field.key} className="space-y-1">
          <Label htmlFor={`project-route-${field.key}`}>{field.label}</Label>
          <Input
            id={`project-route-${field.key}`}
            dir={field.ltr ? "ltr" : "rtl"}
            placeholder={field.placeholder}
            value={form[field.key]}
            onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
          />
        </div>
      ))}
      <ProjectRouteGroups
        tenantId={tenantId}
        selected={form.allowed_groups}
        onChange={(groups) => setForm({ ...form, allowed_groups: groups })}
      />
      {route ? (
        <RouteEditorGrokFields
          route={route}
          grok={grokState.grok}
          onChange={grokState.setGrok}
        />
      ) : null}
      <div className="flex items-start gap-2">
        <Checkbox
          id="project-route-is-default"
          checked={form.is_default}
          onCheckedChange={(checked) =>
            setForm({ ...form, is_default: checked === true })
          }
        />
        <Label htmlFor="project-route-is-default" className="leading-snug">
          ברירת מחדל: הודעה פרטית שלי בלי שם פרויקט מגיעה לכאן, וכרמן עונה רק
          כשפונים אליה בשם או כשהפרויקט לא זמין
        </Label>
      </div>
      <div className="flex gap-2">
        <Button size="sm" disabled={save.isPending} onClick={submit}>
          שמירה
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone}>
          ביטול
        </Button>
      </div>
    </div>
  );
}
