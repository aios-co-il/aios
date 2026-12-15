import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { StepSectionProps } from "../panel/stepSectionProps";

/** Target URL of the webhook action. */
export function WebhookUrlConfig({
  node,
  handleConfigChange,
}: Pick<StepSectionProps, "node" | "handleConfigChange">) {
  if (node.action_type !== "webhook") {
    return null;
  }
  return (
    <div className="space-y-2">
      <Label className="text-right block">כתובת URL</Label>
      <Input
        value={node.configuration?.url || ""}
        onChange={(e) => handleConfigChange("url", e.target.value)}
        placeholder="https://..."
        dir="ltr"
      />
    </div>
  );
}
