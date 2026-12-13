/**
 * Characterization test of the node icon registry, written on the single
 * nodeIcons.tsx before it moved to node-icons/. It pins every registry entry
 * in order, the lookup for every action/step pair, and the HTML each brand
 * icon and NodeIconDisplay variant renders.
 */
import { createHash } from "node:crypto";
import { render } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as icons from "@/components/automations/nodeIcons";

function name(component: unknown) {
  if (!component) {
    return null;
  }
  const c = component as { displayName?: string; name?: string };
  return c.displayName || c.name || "anonymous";
}

function describeConfig(config: icons.NodeIconConfig) {
  return {
    ...config,
    icon: name(config.icon),
    BrandIcon: name(config.BrandIcon),
  };
}

function hash(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

const KEYS = Object.keys(icons.NODE_ICON_MAP);
const STEPS = ["trigger", "action", "agent", "condition", "loop", "nope", ""];

describe("node icons (characterization)", () => {
  // The Google Calendar icon shows today's day of the month; pin the clock.
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-12T10:30:00Z"));
  });
  afterAll(() => {
    vi.useRealTimers();
  });

  it("registry entries, in order", () => {
    const entries = KEYS.map((key) => [
      key,
      describeConfig(icons.NODE_ICON_MAP[key]),
    ]);
    expect({ count: KEYS.length, hash: hash(entries) }).toMatchSnapshot();
  });

  it("lookup for every action and step pair", () => {
    const rows = [...KEYS, "unknown_action", null, undefined, ""].flatMap(
      (action) =>
        STEPS.map((step) =>
          describeConfig(icons.getNodeIconConfig(step, action)),
        ),
    );
    expect({ count: rows.length, hash: hash(rows) }).toMatchSnapshot();
  });

  it("brand icons render", () => {
    const brands = Object.entries(icons)
      .filter(([key]) => key.endsWith("Icon"))
      // Export order follows the source layout; sort to pin only the set.
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, Brand]) => {
        const Component = Brand as React.FC<{ size?: number; src?: string }>;
        const html = [undefined, 14, 32].map((size) => {
          const { container, unmount } = render(<Component size={size} />);
          const out = container.innerHTML;
          unmount();
          return out;
        });
        return [key, html];
      });
    const carmen = render(<icons.CarmenIcon src="https://x.io/c.png" />);
    expect({
      names: brands.map(([key]) => key),
      hash: hash([brands, carmen.container.innerHTML]),
    }).toMatchSnapshot();
  });

  it("NodeIconDisplay variants", () => {
    const html = [...KEYS, "unknown_action", null].flatMap((action) =>
      STEPS.slice(0, 4).map((step) => {
        const { container, unmount } = render(
          <>
            <icons.NodeIconDisplay stepType={step} actionType={action} />
            <icons.NodeIconDisplay
              stepType={step}
              actionType={action}
              size={12}
              className="c"
              carmenImageUrl="https://x.io/a.png"
            />
          </>,
        );
        const out = container.innerHTML;
        unmount();
        return out;
      }),
    );
    expect({ count: html.length, hash: hash(html) }).toMatchSnapshot();
  });
});
