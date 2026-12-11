import type { DbClient } from "../../_shared/supabase-clients.ts";

/** The columns of a GA table, in display order. */
const FIELD_DEFINITIONS = [
  { key: "report_type", name: "סוג דוח", type: "text" },
  { key: "source_medium", name: "מקור / ערוץ", type: "text" },
  { key: "date", name: "תאריך", type: "date" },
  { key: "page_path", name: "נתיב עמוד", type: "text" },
  { key: "sessions", name: "Sessions", type: "number" },
  { key: "users", name: "Users", type: "number" },
  { key: "new_users", name: "New Users", type: "number" },
  { key: "pageviews", name: "Pageviews", type: "number" },
  { key: "bounce_rate", name: "Bounce Rate (%)", type: "number" },
  { key: "avg_session_duration", name: "Avg Duration (sec)", type: "number" },
  { key: "conversions", name: "Conversions", type: "number" },
  { key: "add_to_cart", name: "Add To Cart", type: "number" },
  { key: "purchases", name: "Purchases", type: "number" },
  { key: "purchase_value", name: "Purchase Value", type: "number" },
  { key: "total_revenue", name: "Total Revenue", type: "number" },
  { key: "channel_group", name: "Channel Group", type: "text" },
  { key: "engaged_sessions", name: "Engaged Sessions", type: "number" },
  { key: "engagement_rate", name: "Engagement Rate", type: "number" },
  { key: "events_per_session", name: "Events per Session", type: "number" },
  { key: "event_name", name: "Event Name", type: "text" },
  { key: "event_count", name: "Event Count", type: "number" },
];

/** Upserts the table's columns one by one, each at its list position. */
export async function ensureFields(
  supabase: DbClient,
  tableId: string,
): Promise<void> {
  for (const [position, field] of FIELD_DEFINITIONS.entries()) {
    await supabase.from("crm_fields").upsert(
      {
        table_id: tableId,
        key: field.key,
        name: field.name,
        type: field.type,
        position,
        is_visible: true,
        is_required: false,
        config: {},
      },
      { onConflict: "table_id,key" },
    );
  }
}
