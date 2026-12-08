import { encodeBase64 } from "jsr:@std/encoding@1/base64";

export interface WordpressCredentials {
  username: string;
  app_password: string;
}

/** WordPress application-password auth header. Credentials are UTF-8 encoded before base64,
 * because `btoa` throws on characters outside Latin-1 (for example a Hebrew username). */
export function wordpressBasicAuth(site: WordpressCredentials): string {
  const bytes = new TextEncoder().encode(
    `${site.username}:${site.app_password}`,
  );

  return `Basic ${encodeBase64(bytes)}`;
}
