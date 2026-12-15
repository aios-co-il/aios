// What kapso-whatsapp-connect answers, shared with the web app's Kapso card
// (src/components/whatsapp/KapsoConnectCard.tsx). No imports, so the
// frontend can import it.

/** One number `complete` saved as a line of the organization. */
export type SavedLine = {
  integration_id: string;
  phone_number_id: string;
  display_phone_number: string | null;
  verified_name: string | null;
};

/** The `error` codes the function answers with. */
export type KapsoConnectErrorCode =
  | "unauthorized"
  | "tenant_id_required"
  | "forbidden"
  | "invalid_body"
  | "valid_return_path_required"
  | "kapso_not_configured"
  | "kapso_request_failed"
  | "kapso_no_connected_numbers"
  | "number_connected_to_another_organization"
  | "number_connected_directly"
  | "unsupported_action"
  | "method_not_allowed"
  | "unknown_error";
