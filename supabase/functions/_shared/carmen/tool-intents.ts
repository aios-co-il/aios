import { hasPulseIntent } from "../pulse-request.mjs";

/** A picture, file or recording from a chat that the user wants to see or pass on. */
const WA_MEDIA_INTENT =
  /((תמונ|קובץ|קבצ|מסמך|וידאו|סרטון|הקלט|מדיה|pdf|media).{0,40}(ששלח|שנשלח|שהגיע|שקיבל|מהצ.?אט|מהוואטסאפ|מהווטסאפ|מהקבוצה|קישור|תשלחי|תעבירי))|(קישור.{0,15}(לתמונ|לקובץ|למדיה|להקלט|לסרטון))/i;

/** Supplier invoices the daily import brought in (list_supplier_invoices). */
const SUPPLIER_INVOICE_INTENT =
  /(חשבוני(?:ת|ות)\s*(?:של\s*)?(?:ה)?ספק|חשבוניות\s*(?:שנקלטו|שהגיעו|לבדיקה)|supplier\s*invoice)/i;

/** Carmen asked to speak in another voice (change_carmen_voice). */
const VOICE_CHANGE_INTENT =
  /(תחליפ|להחליף|תשנ|לשנות|תעבר|לעבור|תדבר|לדבר|תענ|לענות).{0,25}(ה?קול|בקול|לקול)(?![א-ת])/;

/** A reminder that rings on the phone, by its sound or before meetings (ring_phone_reminder). */
const PHONE_RING_INTENT =
  /צלצ|התרא(?:ה|ות|ת)|תתריע|להתריע|חליל|ריקוד אירי|נבל(?![א-ת])|מרימבה|\b(?:ring|alarm|ringtone)\b/i;

/** A drive, or a navigation app by name (get_navigation_link). */
const NAVIGATION_INTENT =
  /ני?ווט|ווי?יז(?!ה)|גוגל מפות|איך מגיעים|\b(?:waze|google maps|navigat\w*)\b/i;

/** A PDF to put up for digital signature (create_signature_document). */
const SIGNATURE_INTENT =
  /(?:לחתימה|לחתום|שאחתום|שיחתום|חתימה דיגיטלית|לחתימות)(?![א-ת])|\bfor (?:my )?signature\b/i;

/** Something to do on the phone itself: an app, the music, GPS, duplicates (run_on_phone). */
const ON_PHONE_INTENT =
  /(?:פתח|לפתוח).{0,15}(?:אפליקצי|בטלפון|בנייד)|(?:אנשי ה?קשר|תמונות|סרטונים).{0,25}כפול|כפילויות.{0,25}(?:ב?טלפון|אנשי ה?קשר|תמונות)|(?:תגביר|תנמיכ|תעצר|להגביר|להנמיך|לעצור).{0,20}(?:מוזיקה|ווליום|עוצמה|שיר)|\bgps\b/i;

/**
 * Tools a message's wording asks for, which the lazy router adds even when the
 * semantic match misses them: the pulse, chat media links, supplier invoices, her
 * own voice, rings and actions on the phone, navigation, a PDF to sign.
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
  if (VOICE_CHANGE_INTENT.test(userText)) {
    names.push("change_carmen_voice");
  }
  if (PHONE_RING_INTENT.test(userText)) {
    names.push(
      "ring_phone_reminder",
      "ring_before_meetings",
      "list_phone_rings",
      "cancel_phone_ring",
    );
  }
  if (NAVIGATION_INTENT.test(userText)) {
    names.push("get_navigation_link");
  }
  if (SIGNATURE_INTENT.test(userText)) {
    names.push("create_signature_document", "search_conversation_history");
  }
  if (ON_PHONE_INTENT.test(userText)) {
    names.push("run_on_phone");
  }
  return names;
}
