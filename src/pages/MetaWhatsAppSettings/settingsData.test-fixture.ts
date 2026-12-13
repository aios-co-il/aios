/** Lines and Meta assets the official WhatsApp settings page's tests answer with. */

/** One connected line owned by `owner`. */
function line(
  id: string,
  owner: string | null,
  settings: Record<string, unknown> | null,
): Record<string, unknown> {
  return {
    id,
    user_id: owner,
    display_name: `line ${id}`,
    is_active: true,
    connection_visibility: "org",
    settings,
  };
}

/** Lines covering each card state: Kapso, sync progress, On-Premise, errors, foreign owner. */
export const LINES = [
  line("l-1", "u-1", {
    provider: "kapso",
    waba_id: "w-1",
    phone_number_id: "p-1",
    display_phone_number: "+972 50 1",
    verified_name: "Kapso line",
    quality_rating: "GREEN",
    coexistence_enabled: true,
    history_sync_progress: 40,
    warm_auto_reply_enabled: true,
    warm_auto_reply_text: "thanks",
  }),
  line("l-2", "u-1", {
    phone_number_id: "p-2",
    platform_type: "on_premise",
  }),
  line("l-3", "u-1", {
    phone_number_id: "p-3",
    platform_type: "ON_PREMISE",
    coexistence_enabled: true,
    history_sync_error: "history failed",
  }),
  line("l-4", "u-2", { platform_type: "ON_PREMISE" }),
  line("l-5", null, null),
];

/** One phone number under a WABA. */
function phone(
  id: string,
  platform: string | null,
  onBizApp: boolean,
): Record<string, unknown> {
  return {
    id,
    display_phone_number: platform === null ? null : `+972 ${id}`,
    verified_name: onBizApp ? `name ${id}` : null,
    quality_rating: null,
    platform_type: platform,
    is_on_biz_app: onBizApp,
  };
}

/** Accounts: one with every phone kind and a foreign app, one failing, one empty, one connected. */
export const ACCOUNTS = [
  {
    waba_id: "wa-1",
    name: "First WABA",
    subscribed_apps: [
      { id: "app-1", name: "AIOS" },
      { id: "app-9", name: "Other" },
      { id: "app-8", name: null },
      { id: "", name: "blank" },
    ],
    phone_numbers: [
      phone("ph-1", "ON_PREMISE", false),
      phone("ph-2", "CLOUD_API", false),
      phone("ph-3", null, true),
      phone("ph-4", "on_premise", true),
      phone("ph-5", "PENDING", false),
    ],
  },
  { waba_id: "wa-2", name: null, error: "no access", phone_numbers: [] },
  { waba_id: "wa-3", name: "Empty", subscribed_apps: null, phone_numbers: [] },
  {
    waba_id: "wa-4",
    name: "Connected",
    phone_numbers: [
      phone("p-2", "CLOUD_API", false),
      phone("ph-6", "CLOUD_API", false),
    ],
  },
];

/** A list_assets answer with `accounts`. */
export function assets(
  accounts: Array<Record<string, unknown>>,
  limited = false,
) {
  return {
    data: {
      success: true,
      app_id: "app-1",
      discovery_limited: limited,
      accounts,
    },
  };
}

/** A config answer that reports a saved System User token. */
export const SAVED = {
  data: {
    app_id: "app-1",
    configuration_id: "cfg-1",
    graph_version: "v21.0",
    has_saved_token: true,
    saved_token_last_4: "9f2a",
  },
};
