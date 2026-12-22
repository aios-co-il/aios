/** Return the authenticated external caller, retaining the handler's auth failure. */
export async function readAuthenticatedCaller(client: {
  auth: {
    getUser(): Promise<{
      data: { user: { id: string } | null };
      error: unknown;
    }>;
  };
}) {
  const { data, error } = await client.auth.getUser();

  return error ? null : data.user;
}
