/**
 * Capability checks for the shared WebGL2 liquid-glass engine.
 * The renderer itself lives in `utils/liquid-glass/engine.ts` (MIT).
 */

export type LiquidGlassCapability = {
  client: boolean;
  webgl2: boolean;
  reducedMotion: boolean;
};

/** WebGL glass runs only in the browser, with WebGL2, and without reduced motion. */
export function shouldUseWebglGlass(cap: LiquidGlassCapability): boolean {
  return cap.client && cap.webgl2 && !cap.reducedMotion;
}

const webgl2Cache = new WeakMap<object, boolean>();

export function detectWebgl2(
  doc: Pick<Document, "createElement"> | undefined = typeof document ===
  "undefined"
    ? undefined
    : document,
): boolean {
  if (!doc) return false;
  const cached = webgl2Cache.get(doc);
  if (cached !== undefined) return cached;
  let available = false;
  try {
    const canvas = doc.createElement("canvas");
    if ("getContext" in canvas && typeof canvas.getContext === "function") {
      available = canvas.getContext("webgl2") !== null;
    }
  } catch {
    available = false;
  }
  webgl2Cache.set(doc, available);
  return available;
}

export function readPrefersReducedMotion(
  win:
    | Pick<Window, "matchMedia">
    | undefined = typeof window === "undefined" ? undefined : window,
): boolean {
  if (!win?.matchMedia) return false;
  return win.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Settings toggle or OS preference: either one disables WebGL glass. */
export function isReducedMotionActive(
  settingEnabled: boolean,
  prefersReduced = readPrefersReducedMotion(),
): boolean {
  return settingEnabled || prefersReduced;
}
