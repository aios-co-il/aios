import type { FlowNodeData } from "./types";

const WHATSAPP_ACTIONS = [
  "send_whatsapp",
  "send_greenapi_message",
  "send_meta_whatsapp_message",
  "send_manus_message",
];

/** Agent skins, WhatsApp message text or daily time, shown under the title. */
export function ActionPreview({ node }: { node: FlowNodeData }) {
  const config = node.configuration;
  const isAgent = node.step_type === "agent" || node.action_type === "agent";
  return (
    <>
      {isAgent &&
        Array.isArray(config?.skin_slugs) &&
        config.skin_slugs.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-0.5">
            {config.skin_slugs.slice(0, 3).map((s: string) => (
              <span
                key={s}
                className="text-[9px] bg-orange-500/20 text-orange-700 dark:text-orange-300 rounded px-1 font-medium"
              >
                {s}
              </span>
            ))}
          </div>
        )}
      {WHATSAPP_ACTIONS.includes(node.action_type ?? "") &&
        (config?.message_template ||
          config?.template_name ||
          config?.message) && (
          <p className="text-xs text-muted-foreground truncate">
            {String(
              config.message_template || config.template_name || config.message,
            ).substring(0, 50)}
          </p>
        )}
      {node.action_type === "scheduled_daily" && config?.hour !== undefined && (
        <p className="text-xs text-muted-foreground">
          {String(config.hour).padStart(2, "0")}:
          {String(config.minute ?? 0).padStart(2, "0")} בכל יום
        </p>
      )}
    </>
  );
}
