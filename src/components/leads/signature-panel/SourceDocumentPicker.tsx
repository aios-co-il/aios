import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";

interface SourceDocumentOption {
  id: string;
  title: string;
  template_name: string | null;
  is_template: boolean | null;
}

interface SourceDocumentPickerProps {
  sourceDocId: string;
  onChange: (docId: string) => void;
  loading: boolean;
  documents: Array<SourceDocumentOption>;
}

export function SourceDocumentPicker({
  sourceDocId,
  onChange,
  loading,
  documents,
}: SourceDocumentPickerProps) {
  return (
    <div className="space-y-2">
      <Label>מסמך לשליחה</Label>
      <Select value={sourceDocId} onValueChange={onChange} disabled={loading}>
        <SelectTrigger>
          <SelectValue placeholder={loading ? "טוען..." : "בחר מסמך שמור..."} />
        </SelectTrigger>
        <SelectContent>
          {documents.length === 0 ? (
            <SelectItem value="__none" disabled>
              אין מסמכים שמורים — העלה ושמור למעלה
            </SelectItem>
          ) : (
            documents.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.template_name || t.title}
                {t.is_template ? " (תבנית)" : ""}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
