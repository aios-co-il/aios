// A WABA's phone numbers, with the fields onboarding decides on.
import { graphJson, type GraphList } from "./graph-api.ts";

export const PHONE_FIELDS =
  "id,display_phone_number,verified_name,quality_rating,platform_type,is_on_biz_app";

export type MetaPhone = {
  id: string;
  display_phone_number?: string;
  verified_name?: string;
  quality_rating?: string;
  platform_type?: string;
  is_on_biz_app?: boolean;
};

/** Every number of the WABA. */
export async function listPhoneNumbers(
  wabaId: string,
  token: string,
  graphVersion: string,
): Promise<Array<MetaPhone>> {
  const payload = await graphJson<GraphList<MetaPhone>>(
    `${wabaId}/phone_numbers?fields=${PHONE_FIELDS}`,
    token,
    undefined,
    graphVersion,
  );
  return payload.data ?? [];
}
