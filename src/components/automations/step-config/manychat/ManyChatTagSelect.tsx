import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useManyChatTags } from "./useManyChatTags";
import type { ManyChatActionConfig, ManyChatConfigChange } from "./types";

export function ManyChatTagSelect({
  tenantId,
  configuration,
  onConfigChange,
}: {
  tenantId: string | undefined;
  configuration: ManyChatActionConfig;
  onConfigChange: ManyChatConfigChange;
}) {
  const { data: tags = [], isLoading: loadingTags } = useManyChatTags(tenantId);

  return (
    <div className="space-y-2">
      <Label className="block text-right">טאג להפעלה *</Label>
      {loadingTags ? (
        <p className="text-xs text-muted-foreground">טוען טאגים...</p>
      ) : (
        <Select
          value={
            configuration?.manychat_tag_id
              ? String(configuration.manychat_tag_id)
              : ""
          }
          onValueChange={(v) => onConfigChange("manychat_tag_id", v)}
        >
          <SelectTrigger className="text-right">
            <SelectValue placeholder="בחר טאג ב-ManyChat" />
          </SelectTrigger>
          <SelectContent>
            {tags.map((tag: { id: number; name: string }) => (
              <SelectItem key={tag.id} value={String(tag.id)}>
                {tag.name} ({tag.id})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
