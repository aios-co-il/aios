import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  LABEL,
  type WhatsAppDirectProvider,
} from "../../../../../supabase/functions/_shared/agent-channel/whatsapp-direct-logic.ts";
import { supabase } from "@/integrations/supabase/client";
import { showWriteFailure } from "./showWriteFailure";
import {
  useProjectRouteMutations,
  type ProjectRouteRow,
} from "./useProjectRoutes";

/** The engines, in the order the switch shows them. */
const ENGINES = Object.keys(LABEL) as Array<WhatsAppDirectProvider>;

/**
 * "עובד על": Claude keeps the projects; Cursor or Grok takes what would go to them (engine.ts on
 * the server). The same switch as "עבור לקורסר" / "עבור לקלוד" on WhatsApp, for all the
 * signed-in owner's chat routes.
 */
export function ProjectRoutesEngine({
  tenantId,
  routes,
}: {
  tenantId: string;
  routes: Array<ProjectRouteRow>;
}) {
  const { setEngine } = useProjectRouteMutations(tenantId);
  const current = currentEngine(routes);

  return (
    <div className="flex items-center justify-between gap-2 rounded border p-2">
      <div className="text-sm">
        <div className="font-medium">עובד על</div>
        <div className="text-xs text-muted-foreground">
          Claude שולח לפרויקט; Grok Bot שולח ל־webhook של הפרויקט (או לברירת
          מחדל משותפת). Cursor נשאר לגיבוי.
        </div>
      </div>
      <ToggleGroup
        type="single"
        value={current}
        disabled={setEngine.isPending || routes.length === 0}
        onValueChange={(value) => {
          if (value) {
            setEngine.mutate(value, {
              onError: showWriteFailure,
              onSuccess: () => {
                void syncOwnerEngine(tenantId, value);
              },
            });
          }
        }}
      >
        {ENGINES.map((engine) => (
          <ToggleGroupItem key={engine} value={engine} size="sm">
            {LABEL[engine]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

/** The chat routes' engine: one they all share, else Claude, as the server's question reads it. */
async function syncOwnerEngine(tenantId: string, engine: string) {
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) {
    return;
  }
  const pick =
    engine === "grok" ? "grok" : engine === "claude" ? "claude" : null;
  if (!pick) {
    return;
  }
  await supabase.from("carmen_user_choices").upsert(
    {
      tenant_id: tenantId,
      user_id: user.user.id,
      whatsapp_project_engine: pick,
    },
    { onConflict: "tenant_id,user_id" },
  );
}

function currentEngine(routes: Array<ProjectRouteRow>): WhatsAppDirectProvider {
  const engines = new Set(
    routes
      .filter((route) => route.purpose === "chat")
      .map((route) => route.engine),
  );
  const [only] = [...engines];
  return engines.size === 1 && ENGINES.includes(only as WhatsAppDirectProvider)
    ? (only as WhatsAppDirectProvider)
    : "claude";
}
