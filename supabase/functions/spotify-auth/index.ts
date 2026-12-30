import { handleSpotifyAuth } from "./handler.ts";

Deno.serve((req) => handleSpotifyAuth(req));
