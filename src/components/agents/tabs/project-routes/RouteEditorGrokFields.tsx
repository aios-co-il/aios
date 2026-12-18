import { GrokWebhookFields, type GrokWebhookForm } from "./GrokWebhookFields";
import type { ProjectRouteRow } from "./useProjectRoutes";

export function RouteEditorGrokFields({
  route,
  grok,
  onChange,
}: {
  route: ProjectRouteRow;
  grok: GrokWebhookForm;
  onChange: (g: GrokWebhookForm) => void;
}) {
  return (
    <GrokWebhookFields
      idPrefix={`route-${route.id}`}
      form={grok}
      secretLast4={route.grok_webhook_secret_last4 ?? null}
      onChange={onChange}
    />
  );
}
