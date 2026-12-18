/** Messaging, reminders and housekeeping jobs (cron.job.jobname → meta). See cronJobsCatalog.ts. */
import type { CronJobMeta } from "./cronJobsCatalog";

export const SYSTEM_CRON_JOBS: Record<string, CronJobMeta> = {
  "automation-delay-worker-every-min": {
    label: "המשך אוטומציות אחרי המתנה",
    description:
      "כל דקה: ממשיך אוטומציות ששלב ההמתנה שלהן הסתיים, ושולח את מה שהשלבים הבאים מגדירים.",
    category: "messaging",
    icon: "⏳",
    sends: "whatsapp_email",
  },
  "broadcast-dispatch-every-min": {
    label: "שליחת דיוורים",
    description: "כל דקה: שולח את הדיוורים שתוזמנו, בקצב מוגבל.",
    category: "messaging",
    icon: "📣",
    sends: "whatsapp_email",
  },
  "broadcast-list-sync-hourly": {
    label: "עדכון רשימות דיוור",
    description: "כל שעה: מסנכרן רשימות דיוור דינמיות מגיליונות Google.",
    category: "messaging",
    icon: "📋",
    sends: "none",
  },
  "task-notification-worker-every-minute": {
    label: "התראות משימות",
    description:
      "כל דקה: שולח התראות על משימות חדשות, תזכורות ומשימות באיחור למי שהמשימה הוקצתה לו (לא בשבת).",
    category: "reminders",
    icon: "🔔",
    sends: "whatsapp",
  },
  "check-overdue-tasks-daily": {
    label: "בדיקת משימות באיחור",
    description: "סורק משימות שעבר זמנן ושולח התראות (05:30).",
    category: "reminders",
    icon: "⏰",
    sends: "whatsapp",
    sendsNote: "דרך התראות המשימות.",
  },
  "check-meeting-reminders-daily": {
    label: "תזכורות לפגישות",
    description: "שולח תזכורות לפגישות הקרובות (08:00).",
    category: "reminders",
    icon: "📅",
    sends: "whatsapp",
  },
  "telegram-poll": {
    label: "Telegram — Polling",
    description: "מאזין להודעות חדשות מבוטים בטלגרם.",
    category: "telegram",
    icon: "✈️",
    sends: "telegram",
  },
  "cleanup-automation-delayed-runs": {
    label: "ניקוי המתנות של אוטומציות",
    description:
      "כל לילה: מוחק המתנות של אוטומציות שהסתיימו לפני יותר מ-30 יום.",
    category: "system",
    icon: "🧹",
    sends: "none",
  },
  "cleanup-cron-run-history": {
    label: "ניקוי היסטוריית משימות מתוזמנות",
    description:
      "כל לילה: מוחק רישומי ריצה של משימות מתוזמנות שהתחילו לפני יותר מ-7 ימים.",
    category: "system",
    icon: "🧹",
    sends: "none",
  },
  "cleanup-carmen-memory-outbox": {
    label: "ניקוי תור הזיכרון של כרמן",
    description:
      "כל לילה: מוחק מתור הזיכרון של כרמן אירועים שעובדו לפני יותר מ-7 ימים. הזיכרון עצמו לא נמחק.",
    category: "system",
    icon: "🧹",
    sends: "none",
  },
  "cleanup-carmen-device-actions": {
    label: "ניקוי פעולות הדפדפן של כרמן",
    description:
      "כל לילה: מוחק רישומים של פעולות שכרמן ביקשה מהדפדפן ונוצרו לפני יותר מ-90 יום.",
    category: "system",
    icon: "🧹",
    sends: "none",
  },
  "cleanup-automation-executions": {
    label: "ניקוי היסטוריית אוטומציות",
    description: "כל לילה: מוחק הרצות אוטומציה בנות יותר מ-30 יום.",
    category: "system",
    icon: "🧹",
    sends: "none",
  },
  "whatsapp-outbound-intents-cleanup": {
    label: "ניקוי רישומי שליחה של וואטסאפ",
    description:
      "כל 10 דקות: מוחק רישומים של הודעות פרטיות שקו Manus שלח, שעברו עליהם 10 דקות. הרישום מזהה את ההד של ההודעה בצ'אט של הבעלים עם עצמו.",
    category: "system",
    icon: "🧹",
    sends: "none",
  },
  "cleanup-processed-webhook-messages": {
    label: "ניקוי הודעות webhook",
    description:
      "כל לילה: מוחק רישומי הודעות webhook שטופלו לפני יותר מ-14 יום.",
    category: "system",
    icon: "🧹",
    sends: "none",
  },
  "meta-data-deletion-requests-retention": {
    label: "שמירת בקשות מחיקת מידע",
    description:
      "כל לילה: מוחק רישומי בקשות מחיקת מידע של Meta בני יותר מ-12 חודשים.",
    category: "system",
    icon: "🗑️",
    sends: "none",
  },
  "meeting-summary-sweep": {
    label: "סיכומי פגישות — גיבוי",
    description:
      "כל 10 דקות: סיכום פגישה שטרד Claude לא כתב תוך 30 דקות נכתב ב-GPT-5.5 ונשמר על ההקלטה.",
    category: "system",
    icon: "📝",
    sends: "dashboard",
  },
  "scheduled-report-worker": {
    label: "דוחות מתוזמנים ללקוחות",
    description:
      "כל 5 דקות: שולח דוחות טבלה ודשבורד שמועד השליחה שלהם הגיע (report_schedules), לוואטסאפ או למייל.",
    category: "system",
    icon: "📊",
    sends: "whatsapp_email",
  },
  "agent-url-file-cleanup": {
    label: "ניקוי קבצים שסוכנים שמרו מקישור",
    description:
      "כל יום ב-03:30 UTC: מוחק מהדלי agent-url-files את הקבצים שתוקף הקישור שלהם פג (agent_url_file_link).",
    category: "system",
    icon: "🧹",
    sends: "none",
  },
  "cursor-handoff-sweep": {
    label: "מעקב סוכני Cursor שהופעלו מ-Claude",
    description:
      "כל 5 דקות: בודק handoffs של Cursor שנשלחו לפני יותר מ-10 דקות ולא נענו, ומדווח סטטוס סופי (FINISHED/ERROR) לטרד.",
    category: "system",
    icon: "🔄",
    sends: "none",
  },
  "project-reply-watchdog": {
    label: "פרויקט Claude שלא ענה — מעבר לגרוק",
    description:
      "כל 2 דקות: הודעת וואטסאפ פרטית שפרויקט Claude לא ענה עליה תוך 10 דקות עוברת לגרוק של המסלול, והבעלים מקבל הודעה פעם אחת ב-6 שעות.",
    category: "system",
    icon: "🛟",
    sends: "whatsapp",
  },
};
