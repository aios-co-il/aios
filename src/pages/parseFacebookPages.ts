import type { FacebookPage } from "./FacebookSettingsTypes";

import { isJsonObject } from "@/lib/jsonFields";

/** Read the Facebook pages and optional tokens shown by the settings page. */
export function parseFacebookPages(value: unknown): Array<FacebookPage> {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((page: unknown) => {
    if (!isJsonObject(page)) {
      return [];
    }
    const { id, name, access_token } = page;
    if (typeof id !== "string" || typeof name !== "string") {
      return [];
    }
    return [
      {
        id,
        name,
        ...(typeof access_token === "string" ? { access_token } : {}),
      },
    ];
  });
}
