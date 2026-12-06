import { metaObjectiveGoal } from "../meta-ads/campaign-objectives.ts";

/**
 * Marks a result that is a custom conversion defined by a URL rule. An ad set
 * optimized for one carries the rule in `promoted_object.pixel_rule`, not the
 * conversion id, while insights report it as `offsite_conversion.custom.<id>`
 * (בינת הופמן's webinar campaigns, "ליד - וובינר" on a thank-you page).
 */
const RULE_RESULT_PREFIX = "custom_conversion_rule:";

/** Meta reports each custom conversion as this prefix plus its id. */
const CUSTOM_CONVERSION_PREFIX = "offsite_conversion.custom.";

/** The account's custom conversions, keyed by their normalized pixel rule. */
export type CustomConversionRules = Map<string, Array<string>>;

/**
 * The result marker for a lead campaign's URL-rule custom conversion, whatever
 * its event type: Meta's Result is that conversion, not the pixel Lead event or
 * a "PageView" custom event. Sales and traffic URL rules are often purchase
 * thank-you pages, so those campaigns keep their path (null).
 */
export function leadRuleResultType(
  pixelRule: unknown,
  objective: string,
): string | null {
  if (metaObjectiveGoal(objective) !== "leads") {
    return null;
  }
  return ruleConversionResultType(pixelRule);
}

/**
 * The result marker for a promoted object's URL-rule custom conversion, or
 * null when the rule is not one. A rule on a named custom event keeps the
 * event path: only page-view or event-less rules with a URL condition qualify.
 */
export function ruleConversionResultType(pixelRule: unknown): string | null {
  const ruleEvent = extractPixelRuleEvent(pixelRule);
  if (ruleEvent && ruleEvent !== "PageView") {
    return null;
  }
  const rule = parsePixelRule(pixelRule);
  if (rule === null || !hasUrlCondition(rule)) {
    return null;
  }
  return RULE_RESULT_PREFIX + canonicalJson(rule);
}

/**
 * The custom pixel event a promoted_object `pixel_rule` names, e.g.
 * {"event":{"eq":"NewLead"}} → "NewLead". Null when it names none.
 */
export function extractPixelRuleEvent(pixelRule: unknown): string | null {
  if (!pixelRule) {
    return null;
  }
  const text =
    typeof pixelRule === "string" ? pixelRule : JSON.stringify(pixelRule);
  const match =
    text.match(/"event"\s*:\s*\{\s*"eq"\s*:\s*"([^"]+)"/) ||
    text.match(/"event"\s*:\s*"([^"]+)"/);
  return match ? match[1] : null;
}

/**
 * The rule's key in `CustomConversionRules`: the same rule compares equal
 * whatever its key order or escaping (`\/` against `/`). Null when unreadable.
 */
export function normalizePixelRule(pixelRule: unknown): string | null {
  const rule = parsePixelRule(pixelRule);
  return rule === null ? null : canonicalJson(rule);
}

/**
 * Replace each URL-rule marker with the insights action types of its custom
 * conversion. The rule's conversions when the account defines it; otherwise
 * the row's conversions the account does not list (shared from another
 * account), since a conversion it lists has another rule. With no account
 * list, every conversion in the row: the caller takes the largest.
 */
export function expandRuleResultTypes(
  resultTypes: Array<string> | undefined,
  rowActionTypes: Array<string>,
  rules: CustomConversionRules | null,
): Array<string> | undefined {
  if (!resultTypes?.some((type) => type.startsWith(RULE_RESULT_PREFIX))) {
    return resultTypes;
  }
  const knownIds = new Set([...(rules?.values() ?? [])].flat());
  return resultTypes.flatMap((type) => {
    if (!type.startsWith(RULE_RESULT_PREFIX)) {
      return [type];
    }
    const ids = rules?.get(type.slice(RULE_RESULT_PREFIX.length));
    if (ids && ids.length > 0) {
      return ids.map((id) => CUSTOM_CONVERSION_PREFIX + id);
    }
    return rowActionTypes.filter(
      (actionType) =>
        actionType.startsWith(CUSTOM_CONVERSION_PREFIX) &&
        !knownIds.has(actionType.slice(CUSTOM_CONVERSION_PREFIX.length)),
    );
  });
}

/** The rule as a JSON value; Meta sends it as a JSON string or an object. */
function parsePixelRule(pixelRule: unknown): unknown {
  if (typeof pixelRule === "string") {
    try {
      return JSON.parse(pixelRule);
    } catch {
      return null;
    }
  }
  return pixelRule && typeof pixelRule === "object" ? pixelRule : null;
}

/** Whether any clause of the rule matches on the page URL. */
function hasUrlCondition(rule: unknown): boolean {
  if (Array.isArray(rule)) {
    return rule.some(hasUrlCondition);
  }
  if (rule && typeof rule === "object") {
    return Object.entries(rule).some(
      ([key, value]) => key.toLowerCase() === "url" || hasUrlCondition(value),
    );
  }
  return false;
}

/** JSON with object keys sorted, so equal rules give equal strings. */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value);
}
