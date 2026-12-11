import type { FlagKey, OverallStatus } from "./healthTypes";

export const FLAG_LABELS: Record<FlagKey, string> = {
  sensitive: "רגיש",
  complaint: "תלונה",
  urgent_treatment: "דרוש טיפול דחוף",
  performance_medium_drop: "ירידה בינונית",
  performance_significant_drop: "ירידה משמעותית",
  performance_sharp_drop: "ירידה חדה",
  no_touch_campaign: "לא נגעו בקמפיין",
  drop_no_action: "ירידה + אין טיפול",
  seo_stable: "SEO יציב",
  seo_down: "SEO ירידה",
  no_communication_30d: "אין תקשורת 30+ יום",
  no_communication_45d: "אין תקשורת 45+ יום",
  seo_no_up_2months: "SEO – 2 חודשים ללא עלייה",
};

export const FLAG_COLORS: Record<FlagKey, string> = {
  sensitive: "bg-yellow-100 text-yellow-800 border-yellow-300",
  complaint: "bg-red-100 text-red-800 border-red-300",
  urgent_treatment: "bg-red-200 text-red-900 border-red-400",
  performance_medium_drop: "bg-orange-100 text-orange-800 border-orange-300",
  performance_significant_drop: "bg-red-100 text-red-800 border-red-300",
  performance_sharp_drop: "bg-red-200 text-red-900 border-red-400",
  no_touch_campaign: "bg-purple-100 text-purple-800 border-purple-300",
  drop_no_action: "bg-red-200 text-red-900 border-red-400",
  seo_stable: "bg-blue-100 text-blue-800 border-blue-300",
  seo_down: "bg-orange-100 text-orange-800 border-orange-300",
  no_communication_30d: "bg-gray-100 text-gray-700 border-gray-300",
  no_communication_45d: "bg-gray-200 text-gray-800 border-gray-400",
  seo_no_up_2months: "bg-orange-200 text-orange-900 border-orange-400",
};

export const COMMUNICATION_STATUS_LABELS: Record<string, string> = {
  happy: "😊 מבסוט / תקין",
  wavering: "😐 מתנדנד / רגיש",
  churn_risk: "😟 סכנת נטישה / תלונה",
  not_progressing: "😔 לא מתקדם",
  // Legacy mappings for old data
  normal: "😊 מבסוט / תקין",
  sensitive: "😐 מתנדנד / רגיש",
  complaint: "😟 סכנת נטישה / תלונה",
};

export const COMMUNICATION_STATUS_COLORS: Record<string, string> = {
  happy: "bg-green-100 text-green-800 border-green-300",
  wavering: "bg-yellow-100 text-yellow-800 border-yellow-300",
  churn_risk: "bg-red-100 text-red-800 border-red-300",
  not_progressing: "bg-orange-100 text-orange-800 border-orange-300",
  // Legacy mappings
  normal: "bg-green-100 text-green-800 border-green-300",
  sensitive: "bg-yellow-100 text-yellow-800 border-yellow-300",
  complaint: "bg-red-100 text-red-800 border-red-300",
};

export const INTERACTION_TYPE_LABELS: Record<string, string> = {
  client_initiated: "הלקוח פנה",
  campaigner_initiated: "הקמפיינר פנה",
  call: "שיחה",
  whatsapp: "וואטסאפ",
  meeting: "פגישה",
  other: "אחר",
};

export const SEO_STATUS_LABELS: Record<string, string> = {
  up: "עלייה ↑",
  stable: "יציב →",
  down: "ירידה ↓",
};

export const SEO_STATUS_COLORS: Record<string, string> = {
  up: "bg-green-100 text-green-800 border-green-300",
  stable: "bg-blue-100 text-blue-800 border-blue-300",
  down: "bg-red-100 text-red-800 border-red-300",
};

export const OVERALL_STATUS_CONFIG: Record<
  OverallStatus,
  { label: string; dot: string; bg: string }
> = {
  green: { label: "תקין", dot: "🟢", bg: "bg-green-50 border-green-200" },
  yellow: {
    label: "לתשומת לב",
    dot: "🟡",
    bg: "bg-yellow-50 border-yellow-200",
  },
  red: { label: "דורש טיפול", dot: "🔴", bg: "bg-red-50 border-red-200" },
};

export const SERVICE_LABELS: Record<string, string> = {
  ppc_google: "PPC Google",
  ppc_meta: "PPC Meta",
  seo: "SEO",
  social: "Social",
  full_social: "Full Social",
  social_meta: "Social Meta",
  automation: "Automation",
};

export const TIER_COLORS: Record<string, string> = {
  A: "bg-purple-100 text-purple-800 border-purple-300",
  B: "bg-blue-100 text-blue-800 border-blue-300",
  C: "bg-gray-100 text-gray-700 border-gray-300",
};
