/** DataForSEO's account endpoint, used to test credentials and read the balance. */
const USER_DATA_URL = "https://api.dataforseo.com/v3/appendix/user_data";

/** The account a DataForSEO user_data answer describes. */
export type DataForSeoUser = {
  login?: string;
  timezone?: string;
  money?: { balance?: number; currency?: string };
  limits?: unknown;
};

/** GETs user_data with HTTP Basic credentials. */
export async function fetchUserData(
  email: string,
  password: string,
): Promise<Response> {
  const base64Token = btoa(`${email}:${password}`);
  return await fetch(USER_DATA_URL, {
    method: "GET",
    headers: {
      Authorization: `Basic ${base64Token}`,
      "Content-Type": "application/json",
    },
  });
}

/** The account in a user_data answer body, if any. */
export function userDataOf(body: {
  tasks?: Array<{ result?: Array<DataForSeoUser> }>;
}): DataForSeoUser | undefined {
  return body.tasks?.[0]?.result?.[0];
}
