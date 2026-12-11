import { useRef } from "react";
import { FileText, Target, Upload } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import type { RankOptions, trackedKeywordMatches } from "./gscQueries";
import { TrackedKeywordRow } from "./TrackedKeywordRow";
import type { useTrackedKeywords } from "./useTrackedKeywords";

interface TrackedKeywordsCardProps {
  tracked: ReturnType<typeof useTrackedKeywords>;
  matches: ReturnType<typeof trackedKeywordMatches>;
  seedCount: number;
  rankOpts: RankOptions;
}

/** The tracked phrase list with CSV upload, manual add and each phrase's figures. */
export function TrackedKeywordsCard({
  tracked,
  matches,
  seedCount,
  rankOpts,
}: TrackedKeywordsCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  /** Loads the chosen CSV and clears the input so the same file can be picked again. */
  function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    tracked.loadCsv(file);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Target className="h-5 w-5" />
          מעקב ביטויים
          {seedCount > 0 && (
            <Badge variant="secondary" className="text-xs font-normal">
              מסונכרן מ-Ahrefs ({seedCount})
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-3 items-center">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={handleFileUpload}
            className="hidden"
          />
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            className="gap-2"
          >
            <Upload className="h-4 w-4" />
            טען ביטויים מ-CSV
          </Button>

          <div className="flex gap-2 flex-1 min-w-[200px]">
            <Input
              placeholder="הוסף ביטוי..."
              value={tracked.newKeyword}
              onChange={(e) => tracked.setNewKeyword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && tracked.addKeyword()}
              className="max-w-[300px]"
            />
            <Button onClick={tracked.addKeyword} variant="secondary">
              הוסף
            </Button>
          </div>

          {tracked.trackedKeywords.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={tracked.clearAllKeywords}
              className="text-destructive"
            >
              נקה הכל
            </Button>
          )}
        </div>

        <p className="text-xs text-muted-foreground flex items-center gap-1">
          <FileText className="h-3 w-3" />
          פורמט CSV: עמודה עם הכותרת "keyword", "ביטוי", "query" או "מילת מפתח"
        </p>

        {tracked.trackedKeywords.length > 0 ? (
          <div className="space-y-2">
            <div className="text-sm text-muted-foreground mb-2">
              {matches.filter((k) => k.found).length} מתוך{" "}
              {tracked.trackedKeywords.length} ביטויים נמצאו בנתונים
            </div>
            <div className="grid gap-2">
              {matches.map((item, index) => (
                <TrackedKeywordRow
                  key={index}
                  item={item}
                  rankOpts={rankOpts}
                  onRemove={() => tracked.removeKeyword(item.keyword)}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="text-center py-6 text-muted-foreground">
            <Target className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">
              {seedCount > 0
                ? "טוען ביטויים במעקב מ-Ahrefs…"
                : "הוסף ביטויים למעקב או טען קובץ CSV — או סנכרן דוח SEO עם ביטויים במעקב מ-Ahrefs"}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
