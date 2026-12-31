import { bindToolRoute, type ToolRoute } from "../route.ts";
import { executeFindSpotifyEpisode } from "../../executors/find-spotify-episode.ts";
import { executeFindSpotifyMusic } from "../../executors/find-spotify-music.ts";
import {
  executeConnectSpotify,
  executeSpotifyPlayer,
} from "../../executors/spotify-player.ts";

export const spotifyRoutes: Record<string, ToolRoute> = {
  find_spotify_episode: bindToolRoute(executeFindSpotifyEpisode),
  find_spotify_music: bindToolRoute(executeFindSpotifyMusic),
  connect_spotify: bindToolRoute(executeConnectSpotify),
  spotify_player: bindToolRoute(executeSpotifyPlayer),
};
