/** Whether a workshop file url is a path in the private bucket (needs a signed link), not a full link. */
export function isStoragePath(url: string | null): url is string {
  return !!url && !/^(https?:|data:|blob:)/i.test(url);
}
