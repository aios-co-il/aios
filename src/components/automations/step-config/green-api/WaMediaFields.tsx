import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { GreenApiActionSettings, GreenApiConfigChange } from "./types";
import { WaRadioRow } from "./WaRadioRow";

const MEDIA_TYPES = [
  { value: "none", id: "media-none", text: "ללא" },
  { value: "link", id: "media-link", text: "קישור בהודעה" },
  { value: "file", id: "media-file", text: "קובץ / וידאו" },
];

/** Optional media: a link appended to the message, or a file sent with it as caption. */
export function WaMediaFields({
  configuration,
  onConfigChange,
}: {
  configuration: GreenApiActionSettings;
  onConfigChange: GreenApiConfigChange;
}) {
  const mediaType = configuration?.media_type;
  return (
    <div className="space-y-2 border-t pt-3">
      <WaRadioRow
        bare
        label="קישור מדיה (אופציונלי)"
        value={mediaType || "none"}
        onChange={(v) => onConfigChange("media_type", v)}
        options={MEDIA_TYPES}
      />
      {(mediaType === "link" || mediaType === "file") && (
        <div className="space-y-2">
          <Input
            value={configuration?.media_url || ""}
            onChange={(e) => onConfigChange("media_url", e.target.value)}
            placeholder="https://youtube.com/watch?v=... או קישור לקובץ"
            dir="ltr"
            className="text-right"
          />
          <p className="text-xs text-muted-foreground text-right">
            {mediaType === "link"
              ? "הקישור יצורף לסוף ההודעה — וואטסאפ יציג תצוגה מקדימה אוטומטית"
              : "הקובץ יישלח כקובץ מצורף עם כיתוב מההודעה"}
          </p>
          {mediaType === "file" && (
            <div className="space-y-1">
              <Label className="text-right block text-xs">
                שם קובץ (אופציונלי)
              </Label>
              <Input
                value={configuration?.media_filename || ""}
                onChange={(e) =>
                  onConfigChange("media_filename", e.target.value)
                }
                placeholder="video.mp4"
                dir="ltr"
                className="text-right"
              />
            </div>
          )}
          <p className="text-xs text-muted-foreground text-right">
            ניתן להשתמש במשתנים: {"{{"}video_link{"}}"} וכו׳
          </p>
        </div>
      )}
    </div>
  );
}
