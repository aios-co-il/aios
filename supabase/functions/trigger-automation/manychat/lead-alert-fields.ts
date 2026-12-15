import {
  readManyChatSubscriberFields,
  writeManyChatCustomFields,
} from "./custom-fields.ts";

export function leadAlertFieldMismatches(
  actual: Record<string, string>,
  expected: Record<string, string>,
): Array<string> {
  const mismatches: Array<string> = [];
  for (const [name, value] of Object.entries(expected)) {
    if (actual[name] !== value) {
      mismatches.push(
        `${name}: expected "${value}" got "${actual[name] ?? ""}"`,
      );
    }
  }
  return mismatches;
}

export async function syncManyChatLeadAlertFields(
  baseUrl: string,
  apiKey: string,
  subscriberId: number,
  updates: Array<{
    field_id?: number;
    field_name?: string;
    field_value: string;
  }>,
): Promise<{
  ok: boolean;
  mismatches: Array<string>;
  fields: Record<string, string>;
}> {
  const expected = Object.fromEntries(
    updates
      .filter((fieldUpdate) => fieldUpdate.field_name)
      .map((fieldUpdate) => [
        String(fieldUpdate.field_name),
        fieldUpdate.field_value,
      ]),
  );

  const sleep = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));
  const fieldsMatchExpected = (fields: Record<string, string>) =>
    !leadAlertFieldMismatches(fields, expected).length;

  // Clear stale values first so repeat sends to the same subscriber cannot reuse
  // the previous lead's data inside ManyChat's Flow/template cache.
  const clearUpdates = updates
    .filter((fieldUpdate) => fieldUpdate.field_name)
    .map((fieldUpdate) => ({ ...fieldUpdate, field_value: "-" }));
  if (clearUpdates.length) {
    await writeManyChatCustomFields(
      baseUrl,
      apiKey,
      subscriberId,
      clearUpdates,
    );
    await sleep(500);
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    await writeManyChatCustomFields(baseUrl, apiKey, subscriberId, updates);
    await sleep(attempt === 0 ? 800 : attempt === 1 ? 1200 : 1500);
    const fields = await readManyChatSubscriberFields(
      baseUrl,
      apiKey,
      subscriberId,
    );
    const mismatches = leadAlertFieldMismatches(fields, expected);
    if (mismatches.length) {
      console.warn(
        `[send_whatsapp] field verify attempt ${attempt + 1} failed:`,
        mismatches.join("; "),
      );
      continue;
    }
    // Two stable reads — getInfo can be fresh while sendFlow still snapshots old values.
    await sleep(1000);
    const fieldsAgain = await readManyChatSubscriberFields(
      baseUrl,
      apiKey,
      subscriberId,
    );
    if (fieldsMatchExpected(fieldsAgain)) {
      return { ok: true, mismatches: [], fields: fieldsAgain };
    }
    console.warn(
      "[send_whatsapp] field verify unstable between reads; retrying write",
    );
  }

  const fields = await readManyChatSubscriberFields(
    baseUrl,
    apiKey,
    subscriberId,
  );
  const mismatches = leadAlertFieldMismatches(fields, expected);
  return { ok: false, mismatches, fields };
}
