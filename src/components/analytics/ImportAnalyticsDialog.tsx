import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Upload, FileSpreadsheet } from "lucide-react";
import { useAnalyticsImport } from "./import/useAnalyticsImport";
import { ClientPicker } from "./import/ClientPicker";
import { ImportPreview } from "./import/ImportPreview";
import { ImportResultPanel } from "./import/ImportResultPanel";

interface ImportAnalyticsDialogProps {
  tenantId: string | null;
}

/** Imports a Google Analytics CSV export as synthetic site sessions. */
export function ImportAnalyticsDialog({
  tenantId,
}: ImportAnalyticsDialogProps) {
  const [open, setOpen] = useState(false);
  const {
    parsedData,
    selectedClientId,
    setSelectedClientId,
    isImporting,
    importResult,
    fileInputRef,
    clients,
    handleFileSelect,
    handleImport,
    resetDialog,
  } = useAnalyticsImport(tenantId, open);

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) {
          resetDialog();
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Upload className="h-4 w-4" />
          ייבוא מ-GA
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-w-3xl max-h-[80vh] overflow-y-auto"
        dir="rtl"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5" />
            ייבוא נתונים מ-Google Analytics
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* File upload */}
          <div className="space-y-2">
            <Label>בחר קובץ CSV</Label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleFileSelect}
              className="block w-full text-sm text-muted-foreground
                file:me-4 file:py-2 file:px-4
                file:rounded-lg file:border-0
                file:text-sm file:font-semibold
                file:bg-primary file:text-primary-foreground
                hover:file:bg-primary/90
                cursor-pointer"
            />
            <p className="text-xs text-muted-foreground">
              ייצא נתונים מ-Google Analytics כ-CSV והעלה כאן
            </p>
          </div>

          {clients.length > 0 && (
            <ClientPicker
              clients={clients}
              value={selectedClientId}
              onChange={setSelectedClientId}
            />
          )}

          {parsedData.length > 0 && <ImportPreview rows={parsedData} />}

          {importResult && <ImportResultPanel result={importResult} />}

          {/* Actions */}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              סגור
            </Button>
            <Button
              onClick={handleImport}
              disabled={parsedData.length === 0 || isImporting}
            >
              {isImporting ? "מייבא..." : `ייבא ${parsedData.length} רשומות`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
