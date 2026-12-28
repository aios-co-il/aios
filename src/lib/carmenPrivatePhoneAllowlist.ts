import {
  DEFAULT_IDENTITY_SURFACES,
  isPrivateIdentity,
  type IdentityRow,
} from "./carmenPrivateIdentity";

export type StoredPrivatePhoneRow = {
  phone: string;
  label?: string;
  status?: string;
  source?: string;
  dev_escalation_tier?: string | null;
  surfaces?: Array<string>;
  relationship_note?: string;
  campaigner_id?: string;
  client_id?: string;
};

// Merging assigns one of these sources; stored metadata may contain other strings.
export type PrivatePhoneRow = Omit<StoredPrivatePhoneRow, "source"> & {
  source?: "policy" | "identity" | "automation";
};

export function normalizePrivatePhone(p: string) {
  return (p || "").replace(/\D/g, "");
}

function sourcePriority(source: PrivatePhoneRow["source"]) {
  if (source === "policy") {
    return 3;
  }

  if (source === "identity") {
    return 2;
  }

  if (source === "automation") {
    return 1;
  }

  return 0;
}

/**
 * Merge policy, identities, and automation into one private-allowlist view.
 * With `savedPolicy`, the policy's phones are the list, and an identity only
 * fills in the details of a phone on it.
 */
export function mergePrivatePhoneAllowlist(params: {
  policyPhones?: Array<StoredPrivatePhoneRow>;
  identities?: Array<IdentityRow>;
  automationPhones?: Array<string>;
  savedPolicy?: boolean;
}): Array<PrivatePhoneRow> {
  const byPhone = new Map<string, PrivatePhoneRow>();
  const inPolicy = new Set(
    params.policyPhones?.map((row) => normalizePrivatePhone(row.phone)),
  );

  const upsert = (row: PrivatePhoneRow, priority: number) => {
    const phone = normalizePrivatePhone(row.phone);
    if (phone.length < 9) {
      return;
    }

    const prev = byPhone.get(phone);
    if (!prev || priority >= sourcePriority(prev.source)) {
      byPhone.set(phone, {
        ...prev,
        ...row,
        phone,
        surfaces: row.surfaces?.length
          ? row.surfaces
          : prev?.surfaces || ["whatsapp_private"],
      });
    }
  };

  for (const p of params.automationPhones || []) {
    upsert(
      { phone: p, surfaces: ["whatsapp_private"], source: "automation" },
      1,
    );
  }

  for (const id of params.identities || []) {
    const phone = normalizePrivatePhone(id.phone);
    const listed = inPolicy.has(phone) || byPhone.has(phone);
    if (!isPrivateIdentity(id) || (params.savedPolicy && !listed)) {
      continue;
    }

    upsert(
      {
        phone: id.phone,
        label: id.display_name || undefined,
        status: id.status,
        surfaces: id.surfaces ?? DEFAULT_IDENTITY_SURFACES,
        dev_escalation_tier: id.dev_escalation_tier || null,
        relationship_note: id.relationship_note || undefined,
        source: "identity",
      },
      2,
    );
  }

  for (const p of params.policyPhones || []) {
    upsert({ ...p, source: "policy" }, 3);
  }

  return Array.from(byPhone.values()).sort((a, b) =>
    (a.label || a.phone).localeCompare(b.label || b.phone, "he"),
  );
}

/** The rows with each new phone of `added` appended; rows already listed are kept as they are. */
export function addPrivatePhones(
  rows: Array<PrivatePhoneRow>,
  added: Array<PrivatePhoneRow>,
): Array<PrivatePhoneRow> {
  const listed = new Set(rows.map((row) => normalizePrivatePhone(row.phone)));
  const fresh = added.filter((row) => {
    const phone = normalizePrivatePhone(row.phone);
    if (phone.length < 9 || listed.has(phone)) {
      return false;
    }
    listed.add(phone);
    return true;
  });
  return [...rows, ...fresh];
}

/** Decode stored JSON without discarding supported custom string metadata.
 */
export function decodePrivatePhoneRows(
  value: unknown,
): Array<StoredPrivatePhoneRow> {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((row: unknown) => {
    if (
      !row ||
      typeof row !== "object" ||
      !("phone" in row) ||
      typeof row.phone !== "string"
    ) {
      return [];
    }

    const out: StoredPrivatePhoneRow = { phone: row.phone };
    for (const key of [
      "label",
      "status",
      "source",
      "relationship_note",
      "campaigner_id",
      "client_id",
    ] as const) {
      const v: unknown = Reflect.get(row, key);
      if (typeof v === "string") {
        out[key] = v;
      }
    }
    const tier: unknown = Reflect.get(row, "dev_escalation_tier");
    if (typeof tier === "string" || tier === null) {
      out.dev_escalation_tier = tier;
    }
    if ("surfaces" in row && Array.isArray(row.surfaces)) {
      out.surfaces = row.surfaces.filter(
        (surface: unknown): surface is string => typeof surface === "string",
      );
    }

    return [out];
  });
}
