import {
  gaPresetRange,
  type GaDatePreset,
  type GaDateRange,
} from "./gaDatePreset";

/** A from/to pair that may be half picked. */
interface OpenRange {
  from: Date | undefined;
  to: Date | undefined;
}

/** Where a custom range can come from. */
interface CustomSources {
  usesExternalFilter: boolean;
  external?: OpenRange;
  own: OpenRange;
}

/**
 * A custom range comes from the dashboard when it drives the filter, else
 * from this report's own picker; every other preset is gaPresetRange.
 */
export function resolveGaRange(
  preset: GaDatePreset,
  { usesExternalFilter, external, own }: CustomSources,
): GaDateRange {
  if (preset === "custom") {
    if (usesExternalFilter && external?.from && external?.to) {
      return { start: external.from, end: external.to };
    }
    if (own.from && own.to) {
      return { start: own.from, end: own.to };
    }
  }
  return gaPresetRange(preset);
}
