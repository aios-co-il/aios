import { asRecords, optString } from "../_shared/provider-json.ts";

/** Project the account summaries returned by Google into property choices. */
export function accountProperties(accountSummaries: unknown) {
  const properties: Array<{
    id: unknown;
    name?: string;
    accountName?: string;
    websiteUrl?: string;
  }> = [];
  if (accountSummaries) {
    for (const account of asRecords(accountSummaries)) {
      if (account.propertySummaries) {
        for (const prop of asRecords(account.propertySummaries)) {
          properties.push({
            id: prop.property,
            name: optString(prop.displayName),
            accountName: optString(account.displayName),
          });
        }
      }
    }
  }

  return properties;
}
