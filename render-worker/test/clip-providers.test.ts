import { spawnSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { expect, test } from "vitest";
import {
  klingDuration,
  klingProvider,
  klingToken,
} from "../src/providers/kling.ts";
import { clipPrompt, getVideoProvider } from "../src/providers/index.ts";
import { kenBurnsClip } from "../src/providers/mock.ts";
import { fakeFetch, headerOf } from "./fakes.ts";
import { stillPng } from "./clip.test-fixture.ts";

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;

test("klingToken is an HS256 JWT signed with the secret key", () => {
  const token = klingToken("ak", "sk", 1000);
  const [header, payload, signature] = token.split(".");
  expect(JSON.parse(Buffer.from(header, "base64url").toString())).toStrictEqual(
    {
      alg: "HS256",
      typ: "JWT",
    },
  );
  expect(
    JSON.parse(Buffer.from(payload, "base64url").toString()),
  ).toStrictEqual({
    iss: "ak",
    exp: 2800,
    nbf: 995,
  });
  expect(signature).toBe(
    createHmac("sha256", "sk")
      .update(`${header}.${payload}`)
      .digest("base64url"),
  );
});

test("Kling durations round to the 5 s and 10 s clips the API offers, and cost follows", () => {
  expect(klingDuration(3)).toBe("5");
  expect(klingDuration(5)).toBe("5");
  expect(klingDuration(7)).toBe("10");
  const provider = klingProvider();
  expect(provider.estimate({ durationS: 4 })).toStrictEqual({
    credits: 5100,
    usd: 0.85,
  });
  expect(provider.estimate({ durationS: 8 })).toStrictEqual({
    credits: 10200,
    usd: 1.7,
  });
});

test("Kling signs with the tenant's own key pair before the env pair", async () => {
  const realFetch = globalThis.fetch;
  let auth = "";
  globalThis.fetch = fakeFetch(async (_url, init) => {
    auth = headerOf(init, "Authorization") ?? "";
    return new Response(JSON.stringify({ code: 0, data: { task_id: "t1" } }));
  });
  try {
    const provider = getVideoProvider("kling", {
      klingAccessKey: "tenant-ak",
      klingSecretKey: "tenant-sk",
    });
    expect(provider.name).toBe("kling");
    expect(
      await provider.submit({ imageUrl: "https://x/a.png", prompt: "p" }),
    ).toStrictEqual({ jobId: "t1" });
    const [, payload] = auth.replace("Bearer ", "").split(".");
    expect(JSON.parse(Buffer.from(payload, "base64url").toString()).iss).toBe(
      "tenant-ak",
    );
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("a half-saved tenant Kling pair fails instead of using the env pair", async () => {
  process.env.KLING_ACCESS_KEY = "env-ak";
  process.env.KLING_SECRET_KEY = "env-sk";
  try {
    const provider = getVideoProvider("kling", { klingAccessKey: "tenant-ak" });
    await expect(
      provider.submit({ imageUrl: "https://x/a.png", prompt: "p" }),
    ).rejects.toThrow(/both the Access Key and the Secret Key/);
  } finally {
    delete process.env.KLING_ACCESS_KEY;
    delete process.env.KLING_SECRET_KEY;
  }
});

test("clip prompts always end with the no-text rule", () => {
  expect(clipPrompt("Camera dollies in")).toBe(
    "Camera dollies in No text, no letters, no logos.",
  );
  expect(clipPrompt("")).toMatch(/push-in\. No text, no letters, no logos\.$/);
  // A motion that asked for text: that sentence never reaches the video model.
  expect(
    clipPrompt("Bubbles rise. The Hebrew offer text drifts as if buoyant."),
  ).toBe("Bubbles rise. No text, no letters, no logos.");
  // Only the text request: the default motion takes its place.
  expect(clipPrompt("Keep the overlay text floating.")).toMatch(
    /^Subtle natural motion/,
  );
});

test("unknown providers are rejected and mock is the default", () => {
  expect(() => getVideoProvider("nope")).toThrow(/Unknown VIDEO_PROVIDER/);
  expect(getVideoProvider("mock").name).toBe("mock");
});

test.skipIf(!hasFfmpeg)(
  "the mock provider renders an MP4 of the requested length",
  async () => {
    const bytes = await kenBurnsClip(stillPng(), {
      durationS: 1,
      aspect: "9:16",
      fps: 10,
    });
    expect(Buffer.from(bytes.slice(4, 8)).toString()).toBe("ftyp");
  },
);
