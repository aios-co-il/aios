import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TabsContent } from "@/components/ui/tabs";
import type { SeoGeoKeyword } from "@/lib/seoGeoDb";

/** The project's keywords; checking one promotes it. */
export function KeywordsTab({
  keywords,
  loadingKeywords,
  toggleKeyword,
}: {
  keywords: Array<SeoGeoKeyword>;
  loadingKeywords: boolean;
  toggleKeyword: (row: SeoGeoKeyword, promoted: boolean) => Promise<void>;
}) {
  return (
    <TabsContent value="keywords" className="mt-0 flex-1 overflow-hidden">
      <ScrollArea className="h-full p-4">
        {loadingKeywords ? (
          <Loader2 className="mx-auto animate-spin" />
        ) : (
          <div className="space-y-2">
            {keywords.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                אין ביטויים — בנה תוכנית או סנכרן מ-Ahrefs/מעקב בצ&apos;אט.
              </p>
            ) : null}
            {keywords.map((k) => (
              <Card key={k.id} className="flex items-center gap-3 p-3">
                <Checkbox
                  checked={k.promoted}
                  onCheckedChange={(v) => toggleKeyword(k, !!v)}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">{k.keyword}</div>
                  <div className="text-[10px] text-muted-foreground">
                    {k.source} · {k.intent ?? "—"} · {k.evidence ?? ""}
                  </div>
                </div>
                <Badge variant="outline">{k.priority ?? "medium"}</Badge>
              </Card>
            ))}
          </div>
        )}
      </ScrollArea>
    </TabsContent>
  );
}
