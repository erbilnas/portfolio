import assert from "node:assert/strict";
import { test } from "node:test";
import {
  NAME_MAX,
  NOTE_MAX,
  GLOBAL_SIGN_MAX,
  clientIpFromProxyHeaders,
  createRateLimiter,
  isHoneypotFilled,
  parseForwardedHop,
  sanitizeField,
  stripTags,
} from "./guestbook-sanitize.mjs";

test("stripTags removes markup", () => {
  assert.equal(stripTags('<a href="x">hi</a>'), "hi");
});

test("sanitizeField trims, collapses space, and caps length", () => {
  assert.equal(sanitizeField("  hello   world  ", 20), "hello world");
  assert.equal(sanitizeField("a".repeat(NAME_MAX + 10), NAME_MAX).length, NAME_MAX);
  assert.equal(sanitizeField("<b>note</b>", NOTE_MAX), "note");
});

test("honeypot treats any filled website as bot", () => {
  assert.equal(isHoneypotFilled(""), false);
  assert.equal(isHoneypotFilled(" https://spam "), true);
});

test("rate limiter allows one hit per window", () => {
  const limiter = createRateLimiter(60_000);
  assert.equal(limiter.allow("1.1.1.1"), true);
  assert.equal(limiter.allow("1.1.1.1"), false);
  assert.equal(limiter.allow("2.2.2.2"), true);
});

test("rate limiter enforces a global cap across distinct keys", () => {
  const limiter = createRateLimiter(60_000, 2);
  assert.equal(limiter.allow("1.1.1.1"), true);
  assert.equal(limiter.allow("2.2.2.2"), true);
  assert.equal(limiter.allow("3.3.3.3"), false);
  assert.equal(GLOBAL_SIGN_MAX, 20);
});

test("parseForwardedHop accepts ipv4, ipv4:port, and ipv6 forms", () => {
  assert.equal(parseForwardedHop(" 203.0.113.10 "), "203.0.113.10");
  assert.equal(parseForwardedHop("203.0.113.10:443"), "203.0.113.10");
  assert.equal(parseForwardedHop("2001:db8::1"), "2001:db8::1");
  assert.equal(parseForwardedHop("[2001:db8::1]:443"), "2001:db8::1");
  assert.equal(parseForwardedHop("unknown"), "");
  assert.equal(parseForwardedHop("not-an-ip"), "");
  assert.equal(parseForwardedHop("203.0.113.10; Host:evil"), "");
});

test("clientIpFromProxyHeaders uses the rightmost XFF hop, not the client-controlled leftmost", () => {
  assert.equal(
    clientIpFromProxyHeaders({
      xForwardedFor: "198.51.100.1, 203.0.113.10",
      xRealIp: "198.51.100.1",
      socketIp: "172.18.0.2",
    }),
    "203.0.113.10",
  );
  assert.equal(
    clientIpFromProxyHeaders({
      xForwardedFor: "203.0.113.10",
      xRealIp: "198.51.100.1",
    }),
    "203.0.113.10",
  );
  assert.equal(
    clientIpFromProxyHeaders({
      xRealIp: "203.0.113.10",
      socketIp: "172.18.0.2",
    }),
    "203.0.113.10",
  );
  assert.equal(
    clientIpFromProxyHeaders({
      socketIp: "172.18.0.2",
    }),
    "172.18.0.2",
  );
  assert.equal(clientIpFromProxyHeaders({}), "unknown");
});
