import { type FbPage, GRAPH } from "../context.ts";

/** One page of /me/accounts. */
type PagesAnswer = { data?: Array<FbPage>; paging?: { next?: string } };

/** Every Page the user manages, following paging; tokens from a long-lived user token never expire. */
export async function allManagedPages(
  finalToken: string | undefined,
): Promise<Array<FbPage>> {
  let allPages: Array<FbPage> = [];
  let pagesUrl: string | null =
    `${GRAPH}/me/accounts?fields=id,name,access_token&limit=100&access_token=${finalToken}`;
  while (pagesUrl) {
    const pagesResponse: Response = await fetch(pagesUrl);
    const pagesData: PagesAnswer = await pagesResponse.json();
    if (pagesData.data) {
      allPages = allPages.concat(pagesData.data);
    }
    pagesUrl = pagesData.paging?.next || null;
  }
  return allPages;
}

/** Required permissions the token lacks (see granted-permissions.ts). */
export async function grantedPermissions(
  finalToken: string | undefined,
): Promise<unknown> {
  const permissionsResponse = await fetch(
    `${GRAPH}/me/permissions?access_token=${finalToken}`,
  );
  return await permissionsResponse.json();
}
