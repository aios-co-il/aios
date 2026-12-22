import { isAutomationTrigger } from "@/components/automations/automationTriggers";

const triggerOptions = [
  { value: "task_assigned", label: "משימה שוייכה" },
  { value: "task_collaborator_added", label: "קמפיינר נוסף למשימה" },
  { value: "task_update_added", label: "עדכון נוסף למשימה" },
  { value: "task_status_changed", label: "סטטוס משימה השתנה" },
  { value: "lead_status_changed", label: "סטטוס ליד השתנה" },
  { value: "lead_created", label: "ליד נוצר" },
  { value: "client_created", label: "לקוח נוצר" },
  { value: "client_status_changed", label: "סטטוס לקוח השתנה" },
  { value: "onboarding_status_changed", label: "סטטוס קליטה השתנה" },
  { value: "meeting_created", label: "נוצרה פגישה" },
  { value: "meeting_day_after", label: "יום לאחר קביעת פגישה" },
  { value: "meeting_same_day", label: "ביום הפגישה" },
  { value: "task_calendar_created", label: "משימה נוספה ליומן" },
  { value: "task_overdue", label: "משימה לא הושלמה בזמן" },
  { value: "inbound_webhook_task", label: "קבלת משימה מ-Webhook" },
  { value: "inbound_webhook_lead", label: "קליטת ליד מ-Webhook" },
  { value: "report_alert_triggered", label: "התראת דוח פייסבוק" },
];

export const ADD_AUTOMATION_TRIGGER_OPTIONS = triggerOptions.filter((option) =>
  isAutomationTrigger(option.value),
);

export const EDIT_AUTOMATION_TRIGGER_OPTIONS =
  ADD_AUTOMATION_TRIGGER_OPTIONS.filter(
    (option) =>
      option.value !== "meeting_day_after" &&
      option.value !== "meeting_same_day",
  );
