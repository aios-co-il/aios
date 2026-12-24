import { z } from "zod";
import type { Continent } from "./campaignContinent";

/** Destinations a client counts under another continent, by their name. */
export type MovedDestinations = Partial<Record<string, Continent>>;

/** How one dashboard shows its "לפי יבשות" tab. */
export type ContinentsReportSettings = {
  /** The combined view pairs both platforms' campaigns by destination. */
  groupByDestination: boolean;
  movedDestinations: MovedDestinations;
};

const DEFAULTS: ContinentsReportSettings = {
  groupByDestination: false,
  movedDestinations: {},
};

const settingsSchema = z.object({
  continents_report: z.object({
    group_by_destination: z.boolean().default(false),
    moved_destinations: z
      .record(
        z.enum([
          "asia",
          "africa",
          "europe",
          "america",
          "oceania",
          "antarctica",
        ]),
      )
      .default({}),
  }),
});

/**
 * The dashboard's own `continents_report` setting; a dashboard without a
 * valid one shows the tab as every client does.
 */
export function parseContinentsReportSettings(
  settings: unknown,
): ContinentsReportSettings {
  const parsed = settingsSchema.safeParse(settings);
  if (!parsed.success) {
    return DEFAULTS;
  }
  const { group_by_destination, moved_destinations } =
    parsed.data.continents_report;
  return {
    groupByDestination: group_by_destination,
    movedDestinations: moved_destinations,
  };
}
