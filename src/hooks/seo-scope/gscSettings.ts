import { z } from "zod";

/** Read the fields used to select and display an existing Search Console connection. */
export function readGscSettings(value: unknown) {
  return gscSettingsSchema.parse(value);
}

const siteSchema = z
  .object({
    siteUrl: z.string().optional().catch(undefined),
    permissionLevel: z.string().optional().catch(undefined),
  })
  .catch({});

const clientSites = z
  .unknown()
  .transform(
    (entries) =>
      new Map(
        (z.record(z.unknown()).safeParse(entries).success
          ? Object.entries(entries ?? {})
          : []
        ).flatMap(([key, value]): Array<[string, string]> =>
          typeof value === "string" ? [[key, value]] : [],
        ),
      ),
  )
  .catch(() => new Map<string, string>());

const gscSettingsSchema = z
  .object({
    client_sites: clientSites,
    available_sites: z.array(siteSchema).catch([]),
    google_email: z
      .union([
        z.string(),
        z
          .number()
          .finite()
          .transform((value) => String(value)),
      ])
      .optional()
      .catch(undefined),
    connected_at: z
      .union([
        z.string(),
        z.custom<number>((value) => typeof value === "number"),
      ])
      .nullable()
      .catch(null),
  })
  .catch(() => ({
    client_sites: new Map<string, string>(),
    available_sites: [],
    connected_at: null,
  }));
