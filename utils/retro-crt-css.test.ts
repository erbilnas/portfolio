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

function collectRuleSelectors(source: string): string[] {
  const withoutComments = source.replace(/\/\*[\s\S]*?\*\//g, "");
  const selectors: string[] = [];
  const ruleStart = /([^{}]+)\{/g;
  let match: RegExpExecArray | null;
  while ((match = ruleStart.exec(withoutComments))) {
    const selector = match[1]?.trim() ?? "";
    if (!selector || selector.startsWith("@")) continue;
    selectors.push(selector);
  }
  return selectors;
}

describe("retro CRT css", () => {
  test("gates every polish rule on the secret theme attribute", () => {
    const selectors = collectRuleSelectors(css).filter((selector) =>
      selector.includes("html"),
    );
    expect(selectors.length).toBeGreaterThan(10);
    for (const selector of selectors) {
      expect(selector).toContain('data-secret-theme="retro-crt"');
    }
  });

  test("keeps scanlines from blocking clicks and eases them under reduced motion", () => {
    expect(css).toContain("pointer-events: none");
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).toContain('html.reduce-motion[data-secret-theme="retro-crt"]');
    const mediaSelectors = collectRuleSelectors(css).filter((selector) =>
      selector.includes("body::after"),
    );
    expect(mediaSelectors.length).toBeGreaterThan(0);
    for (const selector of mediaSelectors) {
      expect(selector).toContain('data-secret-theme="retro-crt"');
    }
  });

  test("redefines CRT tokens and remaps hardcoded section fills", () => {
    expect(tokens).toContain("--crt-phosphor:");
    expect(tokens).toContain("--crt-bezel:");
    expect(css).toContain(".bg-white");
    expect(css).toContain(".dark\\:bg-black");
    expect(css).toContain(".bg-neutral-950");
    expect(css).toContain("[data-theme-preview].bg-white");
  });

  test("does not remap solid button fills twice", () => {
    const start = css.indexOf("/* Progress tracks and fills");
    expect(start).toBeGreaterThanOrEqual(0);
    const progressSelectors = collectRuleSelectors(css.slice(start));
    expect(progressSelectors.length).toBeGreaterThan(0);
    for (const selector of progressSelectors) {
      expect(selector).not.toContain(".bg-neutral-900");
      expect(selector).not.toContain(".dark\\:bg-white");
    }
  });
});
