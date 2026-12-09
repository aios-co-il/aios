/**
 * The server instructions every MCP client reads when it connects: coding
 * agents (Lilo and the project threads) check these tools before they act on
 * AIOS data or send a message by another route.
 */
export const SERVER_INSTRUCTIONS = `אלה כלי המערכת של AIOS, אותם כלים של כרמן. לפני שפועלים על לקוחות, לידים, קבוצות או הודעות בדרך אחרת (דפדפן, API ישיר, שליחה ידנית), בודקים אם יש כלי מתאים כאן ומשתמשים בו.
שליחת וואטסאפ בשם דוד: send_message, דרך Green API מהקו האישי שלו. contact_type הוא lead או client (contact_id הוא מזהה הליד או הלקוח), group (contact_id הוא id מ-list_wa_groups, למשל קבוצת לקוח לעדכון שבועי) או phone (contact_id הוא המספר). לאיש צוות לפי שם: send_whatsapp_to_staff. מקו וואטסאפ מסוים של הארגון: send_whatsapp_via_gateway.
כלי שמוציא הודעה מהארגון נכנס לתור האישור של דוד ויוצא רק אחרי שאישר את הנמען והטקסט. אל תנסו לעקוף את התור בשליחה ישירה.`;
