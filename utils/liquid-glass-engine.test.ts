import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  detectWebgl2,
  isReducedMotionActive,
  readPrefersReducedMotion,
  shouldUseWebglGlass,
} from "./liquid-glass-engine";

describe("shouldUseWebglGlass", () => {
  test("requires a client, WebGL2, and motion", () => {
    expect(
      shouldUseWebglGlass({
        client: true,
        webgl2: true,
        reducedMotion: false,
      }),
    ).toBe(true);
  });

  test("falls back during SSR", () => {
    expect(
      shouldUseWebglGlass({
        client: false,
        webgl2: true,
        reducedMotion: false,
      }),
    ).toBe(false);
  });

  test("falls back when WebGL2 is missing", () => {
    expect(
      shouldUseWebglGlass({
        client: true,
        webgl2: false,
        reducedMotion: false,
      }),
    ).toBe(false);
  });

  test("falls back when reduced motion is on", () => {
    expect(
      shouldUseWebglGlass({
        client: true,
        webgl2: true,
        reducedMotion: true,
      }),
    ).toBe(false);
  });
});

describe("detectWebgl2", () => {
  test("returns false without a document", () => {
    expect(detectWebgl2(undefined)).toBe(false);
  });

  test("returns false when getContext yields null", () => {
    const doc = {
      createElement: () =>
        ({
          getContext: () => null,
        }) as unknown as HTMLCanvasElement,
    };
    expect(detectWebgl2(doc)).toBe(false);
  });

  test("returns true when a webgl2 context exists", () => {
    const doc = {
      createElement: () =>
        ({
          getContext: (kind: string) => (kind === "webgl2" ? {} : null),
        }) as unknown as HTMLCanvasElement,
    };
    expect(detectWebgl2(doc)).toBe(true);
  });

  test("caches the result for the same document", () => {
    let calls = 0;
    const doc = {
      createElement: () => {
        calls += 1;
        return {
          getContext: (kind: string) => (kind === "webgl2" ? {} : null),
        } as unknown as HTMLCanvasElement;
      },
    };
    expect(detectWebgl2(doc)).toBe(true);
    expect(detectWebgl2(doc)).toBe(true);
    expect(calls).toBe(1);
  });
});

describe("reduced motion", () => {
  test("honours the settings toggle even if the OS does not", () => {
    expect(isReducedMotionActive(true, false)).toBe(true);
  });

  test("honours the OS preference", () => {
    expect(isReducedMotionActive(false, true)).toBe(true);
  });

  test("allows motion when neither flag is set", () => {
    expect(isReducedMotionActive(false, false)).toBe(false);
  });

  test("readPrefersReducedMotion is false without matchMedia", () => {
    expect(readPrefersReducedMotion(undefined)).toBe(false);
    expect(readPrefersReducedMotion({} as Window)).toBe(false);
  });

  test("readPrefersReducedMotion reads the media query", () => {
    const win = {
      matchMedia: (query: string) =>
        ({
          matches: query === "(prefers-reduced-motion: reduce)",
        }) as MediaQueryList,
    };
    expect(readPrefersReducedMotion(win)).toBe(true);
  });
});

describe("liquid glass vue hosts", () => {
  test("webgl host does not force relative over a caller fixed class", () => {
    const src = readFileSync(
      resolve(import.meta.dir, "../components/ui/liquid-glass/WebglLiquidGlass.vue"),
      "utf8",
    );
    expect(src).toContain('data-glass-host=""');
    expect(src).toContain("layout === 'inline' ? 'relative inline-flex max-w-full' : ''");
    expect(src).not.toMatch(/: 'relative'/);
  });

  test("tab lens syncs after the selected highlight moves", () => {
    const src = readFileSync(
      resolve(import.meta.dir, "../components/ui/liquid-glass/GlassLens.vue"),
      "utf8",
    );
    expect(src).toContain('{ flush: "post" }');
  });
});
