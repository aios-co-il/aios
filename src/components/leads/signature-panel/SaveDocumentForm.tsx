import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface SaveDocumentFormProps {
  companyName?: string | null;
  newDocTitle: string;
  onTitleChange: (title: string) => void;
  uploadFile: File | null;
  onFileChange: (file: File | null) => void;
  isSaving: boolean;
  onSave: () => void;
}

export function SaveDocumentForm({
  companyName,
  newDocTitle,
  onTitleChange,
  uploadFile,
  onFileChange,
  isSaving,
  onSave,
}: SaveDocumentFormProps) {
  return (
    <div className="rounded-lg border bg-card p-3 space-y-3">
      <p className="text-sm font-medium">שמור מסמך חדש</p>
      <div className="space-y-2">
        <Label>שם המסמך</Label>
        <Input
          value={newDocTitle}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder={companyName ? `חוזה - ${companyName}` : "שם המסמך..."}
        />
      </div>
      <div className="space-y-2">
        <Label>קובץ PDF / תמונה</Label>
        <Input
          type="file"
          accept=".pdf,.png,.jpg,.jpeg"
          onChange={(e) => onFileChange(e.target.files?.[0] || null)}
        />
      </div>
      <Button
        variant="secondary"
        onClick={onSave}
        disabled={!uploadFile || !newDocTitle.trim() || isSaving}
      >
        <Save className="h-4 w-4 ml-2" />
        {isSaving ? "שומר..." : "שמור מסמך"}
      </Button>
    </div>
  );
}
