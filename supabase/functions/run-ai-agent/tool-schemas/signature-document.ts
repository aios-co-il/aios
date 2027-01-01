import { SIGNATURE_FIELD_OPTIONS } from "../../_shared/signature/field-types.ts";
import {
  MAX_FIELDS,
  MAX_SIGNERS,
} from "../../_shared/signature-upload/request.ts";

/** Puts a PDF up for digital signature and hands back the signing links. */
export const signatureDocumentTools = [
  {
    name: "create_signature_document",
    description:
      'העלאת PDF לחתימה דיגיטלית במערכת ("תעלי לי את המסמך ששלחתי לחתימה"). הקובץ: message_id של הודעת הוואטסאפ שבה הוא נשלח (מ-search_conversation_history או get_chat_history, ולא להמציא), או chat_file: הקישור של קובץ PDF שצורף בצ׳אט של המערכת, או מכלי ה-MCP גם file_path מ-get_file_upload_links. בלי signers החותם הוא המשתמש שמדבר איתך. מחזיר signing_link אישי לכל חותם. לא שולח כלום ולא חותם: נותנים את הקישור למי שביקש, ולאדם אחר שולחים אותו רק אחרי שהמשתמש אישר. לא עובד בקבוצה. בלי fields החתימה נכנסת בתחתית העמוד האחרון משמאל, ועלולה להסתיר טקסט שם: אומרים למשתמש היכן היא, ומבקשים שיבדוק לפני שהוא חותם. קובעים fields רק אחרי שראו את העמוד או שהמשתמש אמר היכן. אי אפשר להזיז שדה אחר כך: יוצרים מסמך חדש ואומרים למשתמש איזה מסמך למחוק. כשכולם חתמו, הקובץ החתום נשלח במייל לחותמים ולמשתמש.',
    parameters: {
      type: "object",
      required: ["title"],
      properties: {
        message_id: {
          type: "string",
          description: "מזהה הודעת הוואטסאפ עם ה-PDF",
        },
        chat_file: {
          type: "string",
          description:
            "הקישור של ה-PDF, בדיוק כפי שהוא מופיע בשורת הקבצים המצורפים של ההודעה. אם אין קישור בהודעה: last, ה-PDF האחרון שהמשתמש צירף בשעה האחרונה, ואז אומרים לו את שם הקובץ שחזר ב-file",
        },
        file_path: {
          type: "string",
          description:
            "רק מכלי ה-MCP: ה-path ש-get_file_upload_links החזיר ל-PDF",
        },
        title: { type: "string", description: "שם המסמך, כפי שהחותמים יראו" },
        signers: {
          type: "array",
          minItems: 1,
          maxItems: MAX_SIGNERS,
          description: "החותמים. ברירת המחדל: המשתמש שמדבר איתך",
          items: {
            type: "object",
            required: ["name", "email"],
            properties: {
              name: { type: "string" },
              email: { type: "string" },
            },
          },
        },
        fields: {
          type: "array",
          maxItems: MAX_FIELDS,
          description:
            "רשות: מה כל חותם ממלא והיכן. x ו-y הם הפינה השמאלית העליונה של השדה, באחוזים מרוחב העמוד ומגובהו, מהפינה השמאלית העליונה של העמוד",
          items: {
            type: "object",
            required: ["page", "x", "y"],
            properties: {
              type: {
                type: "string",
                enum: SIGNATURE_FIELD_OPTIONS.map(({ type }) => type),
                description: "ברירת המחדל: signature",
              },
              page: { type: "integer", description: "מספר העמוד, מ-1" },
              x: { type: "number", description: "0 עד 100, משמאל" },
              y: { type: "number", description: "0 עד 100, מלמעלה" },
              width: {
                type: "number",
                description: "אחוז מרוחב העמוד; חתימה היא 28",
              },
              height: {
                type: "number",
                description: "אחוז מגובה העמוד; חתימה היא 10",
              },
              signer: {
                type: "integer",
                description: "מקום החותם ברשימת signers, מ-1. ברירת המחדל 1",
              },
            },
          },
        },
      },
    },
  },
];
