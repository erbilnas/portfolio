import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildTrustedOgImageUrl,
  resolveTrustedOgOrigin,
} from "./og-origin.ts";

test("allowlisted hosts resolve to https origins", () => {
  assert.equal(
    resolveTrustedOgOrigin({ host: "erbilnas.com" }),
    "https://erbilnas.com",
  );
  assert.equal(
    resolveTrustedOgOrigin({ host: "preview.erbilnas.com" }),
    "https://preview.erbilnas.com",
  );
  assert.equal(
    resolveTrustedOgOrigin({
      host: "erbilnas.com:443",
      forwardedHost: "preview.erbilnas.com",
    }),
    "https://preview.erbilnas.com",
  );
});

test("spoofed Host and x-forwarded-host fall back to the trusted site URL", () => {
  assert.equal(
    resolveTrustedOgOrigin({
      host: "evil.example",
      siteUrl: "https://erbilnas.com",
    }),
    "https://erbilnas.com",
  );
  assert.equal(
    resolveTrustedOgOrigin({
      host: "erbilnas.com",
      forwardedHost: "attacker.test",
      siteUrl: "https://preview.erbilnas.com",
    }),
    "https://preview.erbilnas.com",
  );
  assert.equal(
    resolveTrustedOgOrigin({
      forwardedHost: "erbilnas.com.evil.example",
      siteUrl: "https://erbilnas.com",
    }),
    "https://erbilnas.com",
  );
  assert.equal(
    resolveTrustedOgOrigin({
      host: "localhost:3000",
      siteUrl: "https://erbilnas.com",
    }),
    "https://erbilnas.com",
  );
  assert.equal(
    resolveTrustedOgOrigin({
      host: "evil.example",
      forwardedHost: "attacker.test",
    }),
    "https://erbilnas.com",
  );
});

test("buildTrustedOgImageUrl keeps locale fallback on the trusted origin", () => {
  assert.equal(
    buildTrustedOgImageUrl({
      host: "preview.erbilnas.com",
      locale: "tr",
    }),
    "https://preview.erbilnas.com/api/og?locale=tr",
  );
  assert.equal(
    buildTrustedOgImageUrl({
      forwardedHost: "cdn.evil.example",
      siteUrl: "https://erbilnas.com",
      locale: "nope",
    }),
    "https://erbilnas.com/api/og?locale=en",
  );
});
