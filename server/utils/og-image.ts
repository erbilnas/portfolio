import { mkdir, writeFile, access, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { fetchSpotifyMusic } from "./spotify-music";
import { fetchYoutubeMusic } from "./youtube-music";

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
export const OG_LOCALES = ["en", "tr", "ja"] as const;
export type OgLocale = (typeof OG_LOCALES)[number];

export const OG_SECTIONS = [
  "welcome",
  "about-me",
  "skills",
  "experience",
  "projects",
  "current-vibes",
  "guestbook",
] as const;
export type OgSection = (typeof OG_SECTIONS)[number];

const SUBTITLE_MAX = 110;
const VIBE_TIMEOUT_MS = 800;
const OG_CACHE_MAX = 32;

const FONT_FILES = [
  "NotoSans-Regular.ttf",
  "NotoSans-SemiBold.ttf",
  "NotoSansJP-Regular.ttf",
] as const;

const SECTION_ALIASES: Record<string, OgSection> = {
  welcome: "welcome",
  about: "about-me",
  "about-me": "about-me",
  aboutme: "about-me",
  skills: "skills",
  experience: "experience",
  projects: "projects",
  vibes: "current-vibes",
  "current-vibes": "current-vibes",
  currentvibes: "current-vibes",
  guestbook: "guestbook",
};

const OG_COPY: Record<
  OgLocale,
  {
    role: string;
    subtitle: string;
    alt: string;
    listening: string;
    playing: string;
    sections: Record<OgSection, string>;
  }
> = {
  en: {
    role: "Senior Software Engineer",
    subtitle: "Shipped work, writing, and current vibes.",
    alt: "Erbil Nas, Senior Software Engineer, erbilnas.com",
    listening: "Listening to {title}",
    playing: "Playing {title}",
    sections: {
      welcome: "Welcome",
      "about-me": "About Me",
      skills: "Skills",
      experience: "Experience",
      projects: "Projects",
      "current-vibes": "Current Vibes",
      guestbook: "Guestbook",
    },
  },
  tr: {
    role: "Kıdemli Yazılım Mühendisi",
    subtitle: "Yayınlanan işler, yazılar ve güncel ilgiler.",
    alt: "Erbil Nas, Kıdemli Yazılım Mühendisi, erbilnas.com",
    listening: "Dinliyor: {title}",
    playing: "Oynuyor: {title}",
    sections: {
      welcome: "Hoş geldiniz",
      "about-me": "Hakkımda",
      skills: "Yetenekler",
      experience: "Deneyim",
      projects: "Projeler",
      "current-vibes": "Güncel İlgiler",
      guestbook: "Ziyaretçi Defteri",
    },
  },
  ja: {
    role: "シニアソフトウェアエンジニア",
    subtitle: "つくったもの、文章、いまの関心。",
    alt: "Erbil Nas、シニアソフトウェアエンジニア、erbilnas.com",
    listening: "再生中: {title}",
    playing: "プレイ中: {title}",
    sections: {
      welcome: "ようこそ",
      "about-me": "自己紹介",
      skills: "スキル",
      experience: "職務経歴",
      projects: "プロジェクト",
      "current-vibes": "いまの関心",
      guestbook: "ゲストブック",
    },
  },
};

export interface OgQuery {
  locale: OgLocale;
  section: OgSection | null;
  includeVibe: boolean;
}

export interface OgCardCopy {
  locale: OgLocale;
  name: string;
  role: string;
  subtitle: string;
  vibe: string | null;
  domain: string;
  alt: string;
}

export interface OgImageResult {
  body: Buffer;
  headers: Record<string, string>;
  contentType: "image/png";
  copy: OgCardCopy;
}

let fontConfigReady: Promise<void> | null = null;

export function firstQueryValue(value: unknown): string {
  if (Array.isArray(value)) return firstQueryValue(value[0]);
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") return "";
  return value;
}

export function sanitizeOgText(value: unknown, max: number): string {
  const raw = firstQueryValue(value)
    .normalize("NFKC")
    .replace(/<[^>]*>/g, " ")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!raw) return "";
  return raw.length > max ? `${raw.slice(0, max - 1).trimEnd()}…` : raw;
}

export function resolveOgLocale(value: unknown): OgLocale {
  const locale = sanitizeOgText(value, 8).toLowerCase();
  return OG_LOCALES.includes(locale as OgLocale) ? (locale as OgLocale) : "en";
}

export function resolveOgSection(value: unknown): OgSection | null {
  const key = sanitizeOgText(value, 32).toLowerCase().replace(/[_\s]+/g, "-");
  return SECTION_ALIASES[key] ?? null;
}

export function parseOgQuery(query: Record<string, unknown> | URLSearchParams): OgQuery {
  const read = (key: string): unknown =>
    query instanceof URLSearchParams ? query.get(key) : query[key];

  const vibeRaw = sanitizeOgText(read("vibe"), 8).toLowerCase();
  const includeVibe = vibeRaw !== "0" && vibeRaw !== "false" && vibeRaw !== "off";

  return {
    locale: resolveOgLocale(read("locale")),
    section: resolveOgSection(read("section")),
    includeVibe,
  };
}

export function resolveOgCopy(query: OgQuery, vibe: string | null = null): OgCardCopy {
  const copy = OG_COPY[query.locale] ?? OG_COPY.en;
  const sectionLabel = query.section ? copy.sections[query.section] : null;

  return {
    locale: query.locale,
    name: "Erbil Nas",
    role: copy.role,
    subtitle: sectionLabel || copy.subtitle,
    vibe: vibe ? sanitizeOgText(vibe, SUBTITLE_MAX) : null,
    domain: "erbilnas.com",
    alt: copy.alt,
  };
}

export function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function wrapOgLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.split(" ").filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = "";

  const pushCurrent = () => {
    if (current) lines.push(current);
    current = "";
  };

  for (const word of words) {
    if (lines.length >= maxLines) break;
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars) {
      current = next;
      continue;
    }
    pushCurrent();
    if (lines.length >= maxLines) break;
    current = word.length > maxChars ? `${word.slice(0, maxChars - 1)}…` : word;
  }

  if (lines.length < maxLines) pushCurrent();
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    const last = lines[maxLines - 1] ?? "";
    lines[maxLines - 1] = last.endsWith("…") ? last : `${last.replace(/[.…]+$/, "")}…`;
  }
  return lines;
}

export function buildOgSvg(copy: OgCardCopy): string {
  const nameLines = wrapOgLines(copy.name, copy.locale === "ja" ? 16 : 18, 2);
  const subtitleLines = wrapOgLines(copy.subtitle, copy.locale === "ja" ? 28 : 42, 2);
  const vibeLines = copy.vibe ? wrapOgLines(copy.vibe, copy.locale === "ja" ? 30 : 46, 1) : [];
  const nameSize = nameLines.length > 1 ? 68 : 84;
  const nameStartY = 236;
  const nameLineHeight = nameSize + 8;
  const subtitleStartY = nameStartY + nameLines.length * nameLineHeight + 20;

  const nameSvg = nameLines
    .map(
      (line, index) =>
        `<text x="96" y="${nameStartY + index * nameLineHeight}" fill="#f5f5f5" font-family="Noto Sans, Noto Sans JP, sans-serif" font-size="${nameSize}" font-weight="600">${escapeXml(line)}</text>`,
    )
    .join("");

  const subtitleSvg = subtitleLines
    .map(
      (line, index) =>
        `<text x="96" y="${subtitleStartY + index * 36}" fill="#b3b3b3" font-family="Noto Sans, Noto Sans JP, sans-serif" font-size="28" font-weight="400">${escapeXml(line)}</text>`,
    )
    .join("");

  const vibeSvg = vibeLines
    .map(
      (line) =>
        `<text x="96" y="${subtitleStartY + subtitleLines.length * 36 + 18}" fill="#d4d4d4" font-family="Noto Sans, Noto Sans JP, sans-serif" font-size="24" font-weight="400">${escapeXml(line)}</text>`,
    )
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}">
  <defs>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#ffffff" stroke-opacity="0.045" stroke-width="1"/>
    </pattern>
    <radialGradient id="glow" cx="16%" cy="18%" r="58%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.10"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="#050505"/>
  <rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="url(#grid)"/>
  <rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="url(#glow)"/>
  <rect x="48" y="48" width="1104" height="534" fill="#ffffff" fill-opacity="0.03" stroke="#ffffff" stroke-opacity="0.10"/>
  <text x="96" y="140" fill="#a3a3a3" font-family="Noto Sans, Noto Sans JP, sans-serif" font-size="22" font-weight="400">${escapeXml(copy.role)}</text>
  ${nameSvg}
  ${subtitleSvg}
  ${vibeSvg}
  <rect x="96" y="518" width="168" height="36" fill="none" stroke="#ffffff" stroke-opacity="0.22"/>
  <text x="180" y="542" text-anchor="middle" fill="#f5f5f5" font-family="Noto Sans, Noto Sans JP, sans-serif" font-size="18" font-weight="400">${escapeXml(copy.domain)}</text>
</svg>`;
}

export function ogCacheControl(includeVibe: boolean): string {
  return includeVibe
    ? "public, max-age=60, s-maxage=120, stale-while-revalidate=600"
    : "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";
}

export function ogResponseHeaders(includeVibe: boolean): Record<string, string> {
  return {
    "Content-Type": "image/png",
    "Cache-Control": ogCacheControl(includeVibe),
    "X-Content-Type-Options": "nosniff",
  };
}

export function buildOgImageUrl(origin: string, locale: unknown = "en"): string {
  const safeOrigin = origin.replace(/\/$/, "") || "https://erbilnas.com";
  return `${safeOrigin}/api/og?locale=${resolveOgLocale(locale)}`;
}

async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function resolveBundledFontDir(): Promise<string | null> {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    join(process.cwd(), "server/assets/og-fonts"),
    join(process.cwd(), ".output/server/assets/og-fonts"),
    join(here, "../assets/og-fonts"),
    join(here, "../../assets/og-fonts"),
    join(here, "../../../server/assets/og-fonts"),
  ];

  for (const dir of candidates) {
    if (await pathExists(join(dir, FONT_FILES[0]))) return dir;
  }
  return null;
}

async function readOgFontBytes(file: string): Promise<Buffer | null> {
  try {
    // Nitro packs server/assets into storage; production has no loose TTF files.
    const raw = await useStorage("assets:server").getItemRaw(`og-fonts:${file}`);
    if (raw) return Buffer.from(raw as ArrayBuffer);
  } catch {
    // Unit tests and local scripts run outside Nitro.
  }

  try {
    const fallback = await useStorage("assets:server").getItemRaw(`og-fonts/${file}`);
    if (fallback) return Buffer.from(fallback as ArrayBuffer);
  } catch {
    // Ignore missing Nitro storage and fall through to the filesystem.
  }

  const sourceDir = await resolveBundledFontDir();
  if (!sourceDir) return null;
  const from = join(sourceDir, file);
  if (!(await pathExists(from))) return null;
  return readFile(from);
}

async function writeFontconfig(fontDir: string, cacheDir: string): Promise<string> {
  await mkdir(cacheDir, { recursive: true });
  const confPath = join(fontDir, "runtime-fonts.conf");
  const conf = `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <dir>${fontDir}</dir>
  <cachedir>${cacheDir}</cachedir>
</fontconfig>
`;
  await writeFile(confPath, conf, "utf8");
  return confPath;
}

export async function ensureOgFontconfig(): Promise<void> {
  if (!fontConfigReady) {
    fontConfigReady = (async () => {
      const runtimeDir = join(tmpdir(), "erbilnas-og-fonts");
      const cacheDir = join(runtimeDir, "cache");
      await mkdir(runtimeDir, { recursive: true });

      let wroteFont = false;
      for (const file of FONT_FILES) {
        const bytes = await readOgFontBytes(file);
        if (!bytes) continue;
        await writeFile(join(runtimeDir, file), bytes);
        wroteFont = true;
      }
      if (!wroteFont) return;

      const confPath = await writeFontconfig(runtimeDir, cacheDir);
      process.env.FONTCONFIG_FILE = confPath;
    })().catch(() => {
      fontConfigReady = null;
    });
  }

  await fontConfigReady;
}

export async function renderOgPng(copy: OgCardCopy): Promise<Buffer> {
  await ensureOgFontconfig();
  const svg = buildOgSvg(copy);
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface OgVibeTrack {
  name?: string;
  artist?: string;
  title?: string;
  is_playing?: boolean;
}

export function formatOgVibe(
  locale: OgLocale,
  track: OgVibeTrack | null | undefined,
): string | null {
  if (!track) return null;
  const title = sanitizeOgText(track.name || track.title, 48);
  if (!title) return null;
  const artist = sanitizeOgText(track.artist, 32);
  const label = artist ? `${title} · ${artist}` : title;
  const copy = OG_COPY[locale] ?? OG_COPY.en;
  const template = track.is_playing ? copy.listening : copy.playing;
  return template.replace("{title}", label);
}

export async function loadOgVibeSummary(
  locale: OgLocale,
  loader?: () => Promise<OgVibeTrack | null>,
  timeoutMs = VIBE_TIMEOUT_MS,
): Promise<string | null> {
  const load =
    loader ??
    (async () => {
      const [spotify, youtube] = await Promise.all([
        fetchSpotifyMusic().catch(() => null),
        fetchYoutubeMusic().catch(() => null),
      ]);
      if (spotify?.name && spotify.is_playing) return spotify;
      if (youtube?.name) return youtube;
      if (spotify?.name) return spotify;
      return null;
    });

  const track = await withTimeout(load(), timeoutMs);
  return formatOgVibe(locale, track);
}

const ogImageCache = new Map<string, { expires: number; result: OgImageResult }>();

function ogCacheKey(query: OgQuery): string {
  return `${query.locale}|${query.section ?? ""}|${query.includeVibe ? "1" : "0"}`;
}

function readOgCache(key: string): OgImageResult | null {
  const hit = ogImageCache.get(key);
  if (!hit) return null;
  if (hit.expires <= Date.now()) {
    ogImageCache.delete(key);
    return null;
  }
  return hit.result;
}

function writeOgCache(key: string, result: OgImageResult, includeVibe: boolean): void {
  if (ogImageCache.size >= OG_CACHE_MAX) {
    const oldest = ogImageCache.keys().next().value;
    if (oldest) ogImageCache.delete(oldest);
  }
  ogImageCache.set(key, {
    expires: Date.now() + (includeVibe ? 60_000 : 3_600_000),
    result,
  });
}

export async function buildOgImage(
  queryInput: Record<string, unknown> | URLSearchParams,
  options?: {
    vibeLoader?: () => Promise<OgVibeTrack | null>;
    timeoutMs?: number;
  },
): Promise<OgImageResult> {
  const query = parseOgQuery(queryInput);
  const cacheable = !options?.vibeLoader;
  const cacheKey = ogCacheKey(query);
  if (cacheable) {
    const cached = readOgCache(cacheKey);
    if (cached) return cached;
  }

  let vibe: string | null = null;

  if (query.includeVibe) {
    try {
      vibe = await loadOgVibeSummary(query.locale, options?.vibeLoader, options?.timeoutMs);
    } catch {
      vibe = null;
    }
  }

  const copy = resolveOgCopy(query, vibe);
  const body = await renderOgPng(copy);
  const result: OgImageResult = {
    body,
    headers: ogResponseHeaders(query.includeVibe),
    contentType: "image/png",
    copy,
  };

  if (cacheable) writeOgCache(cacheKey, result, query.includeVibe);
  return result;
}
