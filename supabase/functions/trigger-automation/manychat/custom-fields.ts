export async function readManyChatSubscriberFields(
  baseUrl: string,
  apiKey: string,
  subscriberId: number,
): Promise<Record<string, string>> {
  try {
    const infoRes = await fetch(
      `${baseUrl}/subscriber/getInfo?subscriber_id=${encodeURIComponent(String(subscriberId))}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
      },
    );
    if (!infoRes.ok) {
      return {};
    }
    const info = await infoRes.json();
    const rows = info?.data?.custom_fields;
    if (!Array.isArray(rows)) {
      return {};
    }
    return Object.fromEntries(
      rows.map((row: { name?: string; value?: unknown }) => [
        String(row.name ?? ""),
        String(row.value ?? ""),
      ]),
    );
  } catch {
    return {};
  }
}

export async function writeManyChatCustomFields(
  baseUrl: string,
  apiKey: string,
  subscriberId: number,
  updates: Array<{
    field_id?: number;
    field_name?: string;
    field_value: string;
  }>,
): Promise<boolean> {
  const batchFields = updates
    .filter((fieldUpdate) => Number.isFinite(fieldUpdate.field_id))
    .map((fieldUpdate) => ({
      field_id: fieldUpdate.field_id,
      field_value: fieldUpdate.field_value,
    }));

  if (batchFields.length > 0) {
    try {
      const batchResponse = await fetch(
        `${baseUrl}/subscriber/setCustomFields`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            subscriber_id: subscriberId,
            fields: batchFields,
          }),
        },
      );
      if (!batchResponse.ok) {
        console.error(
          "setCustomFields batch failed:",
          await batchResponse.text(),
        );
      }
    } catch (batchErr) {
      console.error("setCustomFields batch error:", batchErr);
    }
  }

  // Always follow batch with per-field writes. ManyChat can ACK batch while the
  // Flow/template layer still serves stale values on existing subscribers.
  for (const fieldUpdate of updates) {
    const useByName = Boolean(fieldUpdate.field_name);
    const endpoint = useByName
      ? "subscriber/setCustomFieldByName"
      : "subscriber/setCustomField";
    const body = useByName
      ? {
          subscriber_id: subscriberId,
          field_name: fieldUpdate.field_name,
          field_value: fieldUpdate.field_value,
        }
      : {
          subscriber_id: subscriberId,
          field_id: fieldUpdate.field_id,
          field_value: fieldUpdate.field_value,
        };
    try {
      const fieldResponse = await fetch(`${baseUrl}/${endpoint}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      if (!fieldResponse.ok) {
        console.error(
          `Failed to set custom field ${fieldUpdate.field_id || fieldUpdate.field_name}:`,
          await fieldResponse.text(),
        );
      }
    } catch (fieldErr) {
      console.error(
        `setCustomField error ${fieldUpdate.field_id || fieldUpdate.field_name}:`,
        fieldErr,
      );
    }
  }
  return true;
}
