/** The Facebook Graph API reads get-facebook-forms makes. */

const GRAPH = "https://graph.facebook.com/v21.0";

/** A Facebook page and, when the token reaches it, the page's own token. */
export type GraphPage = { id: string; name: string; access_token?: string };

/** A lead form and its questions as fields. */
export type LeadForm = {
  id: string;
  name: string;
  status: string;
  fields: Array<{ key: string; label: string; type: string }>;
};

/** A lead form as Graph returns it. */
type GraphForm = {
  id: string;
  name: string;
  status: string;
  questions?: Array<{ key: string; label?: string; type: string }>;
};

/** A Graph answer, or the error details Facebook sent. */
export type GraphResult<T> =
  { ok: true; value: T } | { ok: false; details: unknown };

/** Every page the user token reaches, following Graph paging. */
export async function fetchAllPages(
  token: string,
): Promise<GraphResult<Array<GraphPage>>> {
  const allPages: Array<GraphPage> = [];
  let nextUrl = `${GRAPH}/me/accounts?access_token=${token}&fields=id,name,access_token&limit=100`;
  while (nextUrl) {
    const pagesResponse: Response = await fetch(nextUrl);
    const pagesData: {
      data?: Array<GraphPage>;
      paging?: { next?: string };
      error?: unknown;
    } = await pagesResponse.json();
    if (!pagesResponse.ok || pagesData.error) {
      console.error("Error fetching pages:", pagesData.error || pagesData);
      return { ok: false, details: pagesData.error || pagesData };
    }
    if (pagesData.data) {
      allPages.push(...pagesData.data);
    }
    nextUrl = pagesData.paging?.next || "";
  }
  const pages = allPages.map((page) => ({
    id: page.id,
    name: page.name,
    access_token: page.access_token,
  }));
  return { ok: true, value: pages };
}

/** The page's own token as the user token reaches it, or null. */
export async function fetchPageToken(
  pageId: string,
  userToken: string,
): Promise<string | null> {
  const res = await fetch(
    `${GRAPH}/${encodeURIComponent(pageId)}?fields=access_token&access_token=${userToken}`,
  );
  const data = await res.json().catch(() => null);
  if (!res.ok || typeof data?.access_token !== "string") {
    return null;
  }
  return data.access_token;
}

/** The page's lead forms, read with the given token. */
export async function fetchLeadForms(
  pageId: string,
  token: string,
): Promise<GraphResult<Array<LeadForm>>> {
  const formsResponse = await fetch(
    `${GRAPH}/${pageId}/leadgen_forms?access_token=${token}&fields=id,name,status,questions`,
  );
  if (!formsResponse.ok) {
    const errorData = await formsResponse.json();
    console.error("Error fetching forms:", errorData);
    return { ok: false, details: errorData };
  }
  const formsData = await formsResponse.json();
  const list: Array<GraphForm> = formsData.data || [];
  const forms = list.map((form) => ({
    id: form.id,
    name: form.name,
    status: form.status,
    fields: (form.questions || []).map((q) => ({
      key: q.key,
      label: q.label || q.key,
      type: q.type,
    })),
  }));
  return { ok: true, value: forms };
}
