import { z } from "zod";

/** Read the Facebook pages and optional tokens shown by the settings page. */
export function parseFacebookPages(value: unknown): Array<FacebookPage> {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((page) => {
    const parsed = facebookPageSchema.safeParse(page);
    return parsed.success ? [parsed.data] : [];
  });
}

const facebookPageSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    access_token: z.string().optional().catch(undefined),
  })
  .transform(({ id, name, access_token }) => ({
    id,
    name,
    ...(typeof access_token === "string" ? { access_token } : {}),
  }));

export type FacebookPage = z.infer<typeof facebookPageSchema>;
