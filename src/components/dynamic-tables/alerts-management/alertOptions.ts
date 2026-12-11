/** A report_alerts row as the dialog lists and edits it. */
export interface ReportAlert {
  id: string;
  name: string;
  metric: string;
  comparison_type: string;
  operator: string;
  threshold: number;
  is_percentage: boolean;
  is_active: boolean;
}

/** The editable fields of an alert. */
export type AlertFormData = Omit<ReportAlert, "id">;

/** A new alert's starting values. */
export const EMPTY_ALERT_FORM: AlertFormData = {
  name: "",
  metric: "cost_per_lead",
  comparison_type: "week_over_week",
  operator: "increase",
  threshold: 20,
  is_percentage: true,
  is_active: true,
};

/** One choice of a select: stored value and Hebrew label. */
export type AlertOption = { value: string; label: string };

export const METRICS: Array<AlertOption> = [
  { value: "cost_per_lead", label: "עלות לליד" },
  { value: "spend", label: "הוצאות" },
  { value: "leads", label: "לידים" },
  { value: "impressions", label: "חשיפות" },
  { value: "clicks", label: "קליקים" },
  { value: "ctr", label: "CTR" },
  { value: "cpm", label: "CPM" },
  { value: "account_status", label: "חסימת חשבון/אשראי" },
];

export const COMPARISON_TYPES: Array<AlertOption> = [
  { value: "week_over_week", label: "שבוע מול שבוע קודם" },
  { value: "month_over_month", label: "חודש מול חודש קודם" },
  { value: "vs_target", label: "מול יעד קבוע" },
  { value: "no_data", label: "אין נתונים (חסימה)" },
];

export const OPERATORS: Array<AlertOption> = [
  { value: "increase", label: "עליה של יותר מ-" },
  { value: "decrease", label: "ירידה של יותר מ-" },
  { value: "above", label: "מעל" },
  { value: "below", label: "מתחת ל-" },
  { value: "no_data_days", label: "אין נתונים במשך X ימים" },
];

/** An option's label, or the raw value for one the list does not know. */
export function optionLabel(options: Array<AlertOption>, value: string) {
  return options.find((option) => option.value === value)?.label || value;
}

/** The form values of an existing alert. */
export function alertFormData(alert: ReportAlert): AlertFormData {
  return {
    name: alert.name,
    metric: alert.metric,
    comparison_type: alert.comparison_type,
    operator: alert.operator,
    threshold: alert.threshold,
    is_percentage: alert.is_percentage,
    is_active: alert.is_active,
  };
}
