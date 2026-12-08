import { hasPulseIntent } from "../pulse-request.mjs";

/** A picture, file or recording from a chat that the user wants to see or pass on. */
const WA_MEDIA_INTENT =
  /((תמונ|קובץ|קבצ|מסמך|וידאו|סרטון|הקלט|מדיה|pdf|media).{0,40}(ששלח|שנשלח|שהגיע|שקיבל|מהצ.?אט|מהוואטסאפ|מהווטסאפ|מהקבוצה|קישור|תשלחי|תעבירי))|(קישור.{0,15}(לתמונ|לקובץ|למדיה|להקלט|לסרטון))/i;

/** Supplier invoices the daily import brought in (list_supplier_invoices). */
const SUPPLIER_INVOICE_INTENT =
  /(חשבוני(?:ת|ות)\s*(?:של\s*)?(?:ה)?ספק|חשבוניות\s*(?:שנקלטו|שהגיעו|לבדיקה)|supplier\s*invoice)/i;

/**
 * Tools a message's wording asks for, which the lazy router adds even when the
 * semantic match misses them: the pulse, chat media links, supplier invoices.
 */
export function intentToolNames(userText: string): Array<string> {
  const names: Array<string> = [];
  if (hasPulseIntent(userText)) {
    names.push("get_latest_campaign_pulse");
  }
  if (WA_MEDIA_INTENT.test(userText)) {
    names.push("get_whatsapp_media_link", "get_chat_history");
  }
  if (SUPPLIER_INVOICE_INTENT.test(userText)) {
    names.push("list_supplier_invoices");
  }
  return names;
}
