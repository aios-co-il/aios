import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { InvoiceForm } from "./types";

type TextField = Exclude<
  keyof InvoiceForm,
  "supplier_id" | "client_id" | "agency_id"
>;

const FIELDS: Array<{
  key: TextField;
  label: string;
  type?: string;
  wide?: boolean;
}> = [
  { key: "vendor_name", label: "ספק (טקסט)" },
  { key: "invoice_date", label: "תאריך", type: "date" },
  { key: "total_amount", label: "סכום כולל", type: "number" },
  { key: "vat_amount", label: 'מע"מ', type: "number" },
  { key: "description", label: "תיאור", wide: true },
];

/** The extracted text, date and amount inputs of an invoice card. */
export function InvoiceFields({
  form,
  setForm,
  disabled,
}: {
  form: InvoiceForm;
  setForm: (form: InvoiceForm) => void;
  disabled: boolean;
}) {
  return (
    <>
      {FIELDS.map((field) => (
        <div
          key={field.key}
          className={field.wide ? "md:col-span-2 lg:col-span-4" : undefined}
        >
          <Label className="text-xs">{field.label}</Label>
          <Input
            type={field.type}
            step={field.type === "number" ? "0.01" : undefined}
            value={form[field.key]}
            onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
            disabled={disabled}
          />
        </div>
      ))}
    </>
  );
}
