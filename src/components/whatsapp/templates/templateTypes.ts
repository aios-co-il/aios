/** The header kinds a new template can have. */
export type HeaderFormatOption =
  "NONE" | "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT";

/** A header kind that needs an uploaded sample file. */
export type MediaHeaderFormat = Exclude<HeaderFormatOption, "NONE" | "TEXT">;

/** One component of a Meta template as Meta returns it. */
export type MetaTemplateComponent = {
  type: string;
  format?: string;
  text?: string;
  example?: {
    body_text?: Array<Array<string>>;
    header_text?: Array<string>;
    header_handle?: Array<string>;
  };
};

/** A Meta message template as `meta-whatsapp-templates` lists it. */
export type MetaTemplate = {
  id: string;
  name: string;
  status: string;
  category: string;
  language: string;
  parameter_format?: string;
  components: Array<MetaTemplateComponent>;
  rejected_reason?: string | null;
  quality_score?: { score?: string } | null;
};

/** The create dialog's fields. */
export type TemplateForm = {
  name: string;
  category: string;
  language: string;
  headerType: HeaderFormatOption;
  headerText: string;
  headerExample: string;
  body: string;
  footer: string;
  withOptInButton: boolean;
};

/** Whether `format` needs an uploaded sample file. */
export function isMediaHeader(
  format: HeaderFormatOption,
): format is MediaHeaderFormat {
  return format === "IMAGE" || format === "VIDEO" || format === "DOCUMENT";
}
