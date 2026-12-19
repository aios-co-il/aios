/** Untrusted fields of a Meta webhook message; readers narrow them before domain use. */
export type MetaWhatsAppMessage = {
  id?: unknown;
  type?: unknown;
  from?: unknown;
  to?: unknown;
  timestamp?: unknown;
  text?: unknown;
  button?: unknown;
  interactive?: unknown;
  image?: unknown;
  audio?: unknown;
  video?: unknown;
  document?: unknown;
  sticker?: unknown;
  location?: unknown;
  contacts?: unknown;
  reaction?: unknown;
  context?: unknown;
  referral?: unknown;
};

export type MetaWhatsAppSessionInfo = {
  waba_id?: string;
  waba_ids?: Array<string>;
  phone_number_id?: string;
  business_id?: string;
};
