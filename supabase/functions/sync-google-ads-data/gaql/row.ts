import { z } from "npm:zod@3.25.76";

const text = z.union([z.string(), z.number()]).transform(String).optional();
const entity = z.object({ id: text, name: text }).passthrough();
const ad = entity.extend({
  type: z.unknown().optional(),
  finalUrls: z.unknown().optional(),
  responsiveSearchAd: z
    .object({
      headlines: z.unknown().optional(),
      descriptions: z.unknown().optional(),
      path1: z.unknown().optional(),
      path2: z.unknown().optional(),
    })
    .passthrough()
    .optional(),
  expandedTextAd: z
    .object({
      headlinePart1: z.unknown().optional(),
      headlinePart2: z.unknown().optional(),
      headlinePart3: z.unknown().optional(),
      description: z.unknown().optional(),
      description2: z.unknown().optional(),
    })
    .passthrough()
    .optional(),
});
export const gaqlRow = z
  .object({
    campaign: entity
      .extend({
        advertisingChannelType: text,
        biddingStrategyType: text,
        status: text,
        primaryStatus: text,
        primaryStatusReasons: z.array(z.string()).optional(),
      })
      .passthrough()
      .optional(),
    adGroup: entity.optional(),
    adGroupAd: z.object({ ad: ad.optional() }).passthrough().optional(),
    metrics: z
      .object({
        costMicros: text,
        conversions: text,
        conversionsValue: text,
        allConversions: text,
        allConversionsValue: text,
        impressions: text,
        clicks: text,
        ctr: text,
        averageCpc: text,
        costPerConversion: text,
      })
      .passthrough()
      .optional(),
    segments: z.object({ date: text }).passthrough().optional(),
    customer: z.object({ timeZone: text }).passthrough().optional(),
    changeEvent: z
      .object({
        changeDateTime: text,
        changeResourceType: text,
        campaign: text,
      })
      .passthrough()
      .optional(),
  })
  .passthrough();
export const gaqlBatch = z
  .object({ results: z.array(gaqlRow).optional() })
  .passthrough();
export type GaqlBatch = z.infer<typeof gaqlBatch>;
