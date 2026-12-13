import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { hasInvalidVariableSyntax } from "./templateRules";
import {
  type HeaderFormatOption,
  type MediaHeaderFormat,
  isMediaHeader,
} from "./templateTypes";
import type { TemplateFormState } from "./useTemplateForm";

const HEADER_MEDIA_ACCEPT: Record<MediaHeaderFormat, string> = {
  IMAGE: "image/jpeg,image/png,.jpg,.jpeg,.png",
  VIDEO: "video/mp4,.mp4",
  DOCUMENT: "application/pdf,.pdf",
};

const HEADER_MEDIA_HINT: Record<MediaHeaderFormat, string> = {
  IMAGE: "JPEG או PNG, עד 5MB",
  VIDEO: "MP4, עד 16MB",
  DOCUMENT: "PDF, עד 16MB",
};

/** The optional header: none, text (one variable at most) or a media sample. */
export function TemplateHeaderFields({ state }: { state: TemplateFormState }) {
  const { form, setForm, setHeaderFile } = state;

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <Label>כותרת (Header) — אופציונלי</Label>
      <Select
        value={form.headerType}
        onValueChange={(headerType) => {
          setForm({
            ...form,
            headerType: headerType as HeaderFormatOption,
            headerText: "",
            headerExample: "",
          });
          setHeaderFile(null);
        }}
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="NONE">ללא כותרת</SelectItem>
          <SelectItem value="TEXT">טקסט</SelectItem>
          <SelectItem value="IMAGE">תמונה</SelectItem>
          <SelectItem value="VIDEO">וידאו</SelectItem>
          <SelectItem value="DOCUMENT">PDF / מסמך</SelectItem>
        </SelectContent>
      </Select>

      {form.headerType === "TEXT" && <TextHeader state={state} />}

      {isMediaHeader(form.headerType) && (
        <MediaHeader state={state} format={form.headerType} />
      )}
    </div>
  );
}

/** The header text and, with `{{1}}`, its example. */
function TextHeader({ state }: { state: TemplateFormState }) {
  const { form, setForm, formHeaderVariables } = state;

  return (
    <div className="space-y-2">
      <Input
        value={form.headerText}
        onChange={(event) =>
          setForm({
            ...form,
            headerText: event.target.value.slice(0, 60),
          })
        }
        placeholder="ברוכים הבאים {{1}}"
      />
      <p className="text-xs text-muted-foreground">
        עד 60 תווים · משתנה אחד לכל היותר: {"{{1}}"}
      </p>
      {hasInvalidVariableSyntax(form.headerText) && (
        <p className="text-xs text-destructive">
          משתנה בכותרת חייב להיות {"{{1}}"} בלבד.
        </p>
      )}
      {formHeaderVariables.length === 1 && (
        <div className="space-y-2">
          <Label>דוגמה לכותרת {`{{1}}`}</Label>
          <Input
            value={form.headerExample}
            onChange={(event) =>
              setForm({
                ...form,
                headerExample: event.target.value,
              })
            }
            placeholder="אלי"
          />
        </div>
      )}
    </div>
  );
}

/** The sample file Meta reviews the media header with. */
function MediaHeader({
  state,
  format,
}: {
  state: TemplateFormState;
  format: MediaHeaderFormat;
}) {
  const { headerFile, setHeaderFile } = state;

  return (
    <div className="space-y-2">
      <Input
        type="file"
        accept={HEADER_MEDIA_ACCEPT[format]}
        onChange={(event) => setHeaderFile(event.target.files?.[0] ?? null)}
      />
      <p className="text-xs text-muted-foreground">
        {HEADER_MEDIA_HINT[format]} · הקובץ יועלה ל-Meta כדוגמה לאישור התבנית.
      </p>
      {headerFile && (
        <p className="text-xs text-muted-foreground" dir="ltr">
          {headerFile.name} ({Math.ceil(headerFile.size / 1024)} KB)
        </p>
      )}
    </div>
  );
}
