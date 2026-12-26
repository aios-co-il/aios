import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isAllowedNavigation,
  isAppOrigin,
  resolveEnv,
} from "./allowed-origins.ts";

test("resolveEnv defaults to production", () => {
  assert.equal(resolveEnv(undefined), "production");
  assert.equal(resolveEnv("staging"), "staging");
  assert.equal(resolveEnv("anything"), "production");
});

test("navigation stays on the app and its API only", () => {
  assert.equal(
    isAllowedNavigation("https://aios.co.il/chat", "production"),
    true,
  );
  assert.equal(
    isAllowedNavigation("https://staging.aios.co.il/", "production"),
    false,
  );
  assert.equal(
    isAllowedNavigation("https://evil.example/", "production"),
    false,
  );
  assert.equal(isAllowedNavigation("not a url", "production"), false);
  assert.equal(
    isAllowedNavigation(
      "https://accounts.google.com/o/oauth2/v2/auth",
      "production",
    ),
    true,
  );
});

test("only the app origin gets microphone access", () => {
  assert.equal(isAppOrigin("https://aios.co.il/x", "production"), true);
  assert.equal(isAppOrigin("https://api.aios.co.il/", "production"), false);
  assert.equal(
    isAppOrigin("https://accounts.google.com/", "production"),
    false,
  );
  assert.equal(
    isAppOrigin("https://aios.co.il.evil.com/", "production"),
    false,
  );
});
