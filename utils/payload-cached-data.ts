type PayloadCacheApp = {
  isHydrating: boolean;
  payload: { data: Record<string, unknown> };
  static: { data: Record<string, unknown> };
};

/**
 * Nuxt's default cache only reads the SSR payload while `isHydrating` is true.
 * Lazy-hydrated sections mount later, so the first client render must still
 * reuse that payload or it will diverge from the server HTML.
 */
export function getPayloadCachedData<T>(
  key: string,
  nuxtApp: PayloadCacheApp,
  ctx: { cause: string } = { cause: "initial" },
): T | undefined {
  if (ctx.cause !== "initial" && !nuxtApp.isHydrating) {
    return undefined;
  }
  if (Object.hasOwn(nuxtApp.payload.data, key)) {
    const value = nuxtApp.payload.data[key] as T;
    if (value !== undefined) return value;
  }
  if (Object.hasOwn(nuxtApp.static.data, key)) {
    const value = nuxtApp.static.data[key] as T;
    if (value !== undefined) return value;
  }
  return undefined;
}
