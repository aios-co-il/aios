/** Saved source documents and documents sent to the lead, for the lead signature panel's characterization test. */

type Row = Record<string, unknown>;

export const SOURCES: Array<Row> = [
  {
    id: "s-1",
    title: "חוזה",
    template_name: null,
    is_template: false,
    status: "draft",
    created_at: "2026-11-01T10:00:00Z",
    file_url: "t/a.pdf",
  },
  {
    id: "s-2",
    title: "הצעה",
    template_name: "תבנית הצעה",
    is_template: true,
    status: "draft",
    created_at: "2026-10-01T10:00:00Z",
    file_url: "t/b.pdf",
  },
];

export const LEAD_DOCS: Array<Row> = [
  {
    id: "d-1",
    title: "חוזה שנשלח",
    status: "pending",
    created_at: "2026-11-05T08:30:00Z",
    signed_file_url: null,
    saved_to_entity_at: null,
    signature_recipients: [
      { name: "דנה", email: "d@x.co", sign_token: "tok-1", status: "pending" },
    ],
  },
  {
    id: "d-2",
    title: "נחתם",
    status: "completed",
    created_at: "2026-11-06T09:00:00Z",
    signed_file_url: "t/signed.pdf",
    saved_to_entity_at: "2026-11-06T10:00:00Z",
    signature_recipients: [
      { name: "דנה", sign_token: "tok-2", status: "signed" },
    ],
  },
  {
    id: "d-3",
    title: "קישור",
    status: "completed",
    created_at: "2026-11-07T09:00:00Z",
    signed_file_url: "https://files.test/s.pdf",
    saved_to_entity_at: null,
    signature_recipients: [],
  },
  {
    id: "d-4",
    title: "מוזר",
    status: "weird",
    created_at: "2026-11-08T09:00:00Z",
    signed_file_url: "t/partial.pdf",
    saved_to_entity_at: null,
    signature_recipients: [
      { name: "רון", status: "pending" },
      { sign_token: "tok-4", status: "pending" },
    ],
  },
];
