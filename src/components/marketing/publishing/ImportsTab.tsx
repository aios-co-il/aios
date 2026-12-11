import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  CheckCircle2,
  FileSpreadsheet,
  Globe2,
  Loader2,
  Upload,
} from "lucide-react";
import { ImportPreviewRow } from "./ImportPreviewRow";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TabsContent } from "@/components/ui/tabs";
import type { PublishingStudioState } from "./usePublishingStudio";

/** The Excel import tab: network setup, upload and preview. */
export function ImportsTab({ studio }: { studio: PublishingStudioState }) {
  const {
    busy,
    createDefaultSites,
    fileName,
    importRows,
    inputRef,
    loadingSites,
    parseWorkbook,
    previewRows,
    sheetCount,
    sites,
  } = studio;

  return (
    <TabsContent value="imports" className="min-h-0 flex-1 mt-0">
      <ScrollArea className="h-full">
        <div className="space-y-4 p-5">
          {!sites.some((site) => site.destination_type === "pbn") &&
            !loadingSites && (
              <Card className="flex items-center gap-4 border-amber-300 bg-amber-50 p-4">
                <Globe2 className="h-8 w-8 text-amber-600" />
                <div className="flex-1">
                  <h3 className="font-bold">הוספת רשת המגזינים</h3>
                  <p className="text-xs text-muted-foreground">
                    הפעולה יוצרת עשרה יעדי PBN במצב טיוטה. היא לא פורסת
                    דומיינים.
                  </p>
                </div>
                <Button onClick={createDefaultSites} disabled={busy}>
                  {busy && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
                  יצירת 10 מגזינים
                </Button>
              </Card>
            )}
          <Card className="p-5">
            <div className="flex items-center gap-4">
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-emerald-100">
                <FileSpreadsheet className="h-6 w-6 text-emerald-700" />
              </div>
              <div className="flex-1">
                <h3 className="font-bold">העלאת טבלת קישורים</h3>
                <p className="text-xs text-muted-foreground">
                  המערכת קוראת את כל הגיליונות ומזהה לקוח, ביטוי, נושא ו-URL.
                </p>
              </div>
              <Input
                ref={inputRef}
                className="hidden"
                type="file"
                accept=".xlsx,.xls"
                onChange={(event) =>
                  event.target.files?.[0] &&
                  parseWorkbook(event.target.files[0])
                }
              />
              <Button
                variant="outline"
                onClick={() => inputRef.current?.click()}
                disabled={busy}
              >
                <Upload className="ml-2 h-4 w-4" />
                בחר Excel
              </Button>
            </div>
          </Card>
          {previewRows.length > 0 && (
            <Card className="overflow-hidden">
              <div className="flex items-center border-b p-4">
                <div className="flex-1">
                  <h3 className="font-bold">תצוגה מקדימה — {fileName}</h3>
                  <p className="text-xs text-muted-foreground">
                    {previewRows.length} שורות · {sheetCount} גיליונות · מסודר
                    מיוני אחורה
                  </p>
                </div>
                <Button
                  onClick={importRows}
                  disabled={
                    busy ||
                    !sites.length ||
                    previewRows.some((row) => row.errors.length > 0)
                  }
                >
                  {busy ? (
                    <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="ml-2 h-4 w-4" />
                  )}
                  ייבא משימות
                </Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="p-3 text-right">חודש שיוך</th>
                      <th className="p-3 text-right">לקוח</th>
                      <th className="p-3 text-right">
                        ביטוי עוגן וקישור חיצוני
                      </th>
                      <th className="p-3 text-right">נושא ומקור</th>
                      <th className="p-3 text-right">יעד פרסום</th>
                      <th className="p-3 text-right">קטגוריה</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows
                      .sort((a, b) =>
                        b.sourceMonth.localeCompare(a.sourceMonth),
                      )
                      .slice(0, 200)
                      .map((row, index) => {
                        return (
                          <ImportPreviewRow
                            key={`${row.sheetName}-${row.rowNumber}`}
                            row={row}
                            index={index}
                            studio={studio}
                          />
                        );
                      })}
                  </tbody>
                </table>
                {previewRows.length > 200 && (
                  <div className="p-3 text-center text-xs text-muted-foreground">
                    מוצגות 200 השורות הראשונות מתוך {previewRows.length}
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>
      </ScrollArea>
    </TabsContent>
  );
}
