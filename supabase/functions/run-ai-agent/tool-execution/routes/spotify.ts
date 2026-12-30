import { bindToolRoute, type ToolRoute } from "../route.ts";
import { executeFindSpotifyEpisode } from "../../executors/find-spotify-episode.ts";
import {
  executeConnectSpotify,
  executeSpotifyPlayer,
} from "../../executors/spotify-player.ts";

export const spotifyRoutes: Record<string, ToolRoute> = {
  find_spotify_episode: bindToolRoute(executeFindSpotifyEpisode),
  connect_spotify: bindToolRoute(executeConnectSpotify),
  spotify_player: bindToolRoute(executeSpotifyPlayer),
};
