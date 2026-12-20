export const OG_ALLOWED_HOSTS = ["erbilnas.com", "preview.erbilnas.com"] as const;
export const OG_DEFAULT_ORIGIN = "https://erbilnas.com";

const ALLOWED_HOSTS = new Set<string>(OG_ALLOWED_HOSTS);

export function normalizeOgHost(value: unknown): string {
  const raw = String(value ?? "")
    .split(",")[0]
    ?.trim()
    .toLowerCase();
  if (!raw) return "";

  try {
    if (raw.includes("://")) {
      return new URL(raw).hostname.replace(/\.$/, "");
    }
  } catch {
    return "";
  }

  return raw.replace(/:\d+$/, "").replace(/\.$/, "");
}

export function normalizeOgSiteUrl(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return OG_DEFAULT_ORIGIN;

  try {
    const url = new URL(raw.includes("://") ? raw : `https://${raw}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return OG_DEFAULT_ORIGIN;
    }
    return url.origin;
  } catch {
    return OG_DEFAULT_ORIGIN;
  }
}

export function resolveTrustedOgOrigin(input: {
  host?: unknown;
  forwardedHost?: unknown;
  siteUrl?: unknown;
}): string {
  const fallback = normalizeOgSiteUrl(input.siteUrl);
  const candidate =
    normalizeOgHost(input.forwardedHost) || normalizeOgHost(input.host);

  if (candidate && ALLOWED_HOSTS.has(candidate)) {
    return `https://${candidate}`;
  }

  return fallback;
}

export function buildTrustedOgImageUrl(input: {
  host?: unknown;
  forwardedHost?: unknown;
  siteUrl?: unknown;
  locale?: unknown;
}): string {
  const origin = resolveTrustedOgOrigin(input);
  const locale = String(input.locale ?? "en").toLowerCase();
  const safeLocale = locale === "tr" || locale === "ja" ? locale : "en";
  return `${origin}/api/og?locale=${safeLocale}`;
}
