import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  LABEL,
  type WhatsAppDirectProvider,
} from "../../../../../supabase/functions/_shared/agent-channel/whatsapp-direct-logic.ts";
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
          כש-Claude לא זמין, מה שהיה הולך לפרויקט נשלח ל-Cursor או ל-Grok.
        </div>
      </div>
      <ToggleGroup
        type="single"
        value={current}
        disabled={setEngine.isPending || routes.length === 0}
        onValueChange={(value) => {
          if (value) {
            setEngine.mutate(value, { onError: showWriteFailure });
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
