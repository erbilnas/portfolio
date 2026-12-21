import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const css = readFileSync(
  resolve(import.meta.dir, "../assets/css/retro-crt.css"),
  "utf8",
);
const tokens = readFileSync(
  resolve(import.meta.dir, "../assets/css/tailwind.css"),
  "utf8",
);

describe("retro CRT css", () => {
  test("gates every polish rule on the secret theme attribute", () => {
    const selectors = css
      .split("}")
      .map((block) => block.split("{")[0] ?? "")
      .filter((selector) => selector.includes("html"));
    expect(selectors.length).toBeGreaterThan(10);
    for (const selector of selectors) {
      expect(selector).toContain('data-secret-theme="retro-crt"');
    }
  });

  test("keeps scanlines from blocking clicks and eases them under reduced motion", () => {
    expect(css).toContain("pointer-events: none");
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).toContain("html.reduce-motion[data-secret-theme=\"retro-crt\"]");
  });

  test("redefines CRT tokens and remaps hardcoded section fills", () => {
    expect(tokens).toContain("--crt-phosphor:");
    expect(tokens).toContain("--crt-bezel:");
    expect(css).toContain(".bg-white");
    expect(css).toContain(".dark\\:bg-black");
    expect(css).toContain(".bg-neutral-950");
  });
});
