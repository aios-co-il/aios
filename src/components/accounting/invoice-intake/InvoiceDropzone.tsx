import { Loader2, Upload } from "lucide-react";

/** Drop area and hidden file picker for invoice images and PDFs. */
export function InvoiceDropzone({
  uploading,
  onFiles,
}: {
  uploading: boolean;
  onFiles: (files: FileList | null) => void;
}) {
  return (
    <div
      className="border-2 border-dashed border-border rounded-lg p-8 text-center hover:border-primary transition-colors cursor-pointer"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        onFiles(e.dataTransfer.files);
      }}
      onClick={() => document.getElementById("invoice-file-input")?.click()}
    >
      <input
        id="invoice-file-input"
        type="file"
        accept="image/*,application/pdf"
        multiple
        className="hidden"
        onChange={(e) => onFiles(e.target.files)}
      />
      {uploading ? (
        <div className="flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          מעלה ומזהה...
        </div>
      ) : (
        <>
          <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
          <p className="font-medium">גרור קבצים לכאן או לחץ להעלאה</p>
          <p className="text-sm text-muted-foreground mt-1">
            תמונות (JPG/PNG) או PDF
          </p>
        </>
      )}
    </div>
  );
}
