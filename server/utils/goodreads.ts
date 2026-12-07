import type {
  GoodreadsBook,
  GoodreadsReadingStats,
} from "~/types/current-vibes";

export interface ShelfCounts {
  read: number;
  currentlyReading: number;
  toRead: number;
}

export interface YearInBooksBook {
  title: string;
  author: string;
  image: string;
  link: string;
  bookId?: string;
}

export interface YearInBooksStats {
  year: number;
  booksThisYear?: number;
  pagesRead?: number;
  averageRating?: number;
  books: YearInBooksBook[];
}

export const GOODREADS_BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

export function decodeHtmlEntities(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lrm;/gi, "")
    .replace(/&hellip;/gi, "…")
    .replace(/&#(?:x([0-9a-f]+)|(\d+));/gi, (_, hex, dec) =>
      String.fromCharCode(hex ? Number.parseInt(hex, 16) : Number.parseInt(dec, 10)),
    )
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .trim();
}

export function upgradeCoverUrl(url: string): string {
  if (!url) return url;
  // Prefer a readable cover over the tiny profile thumb (_SX98_).
  return url.replace(/\._[A-Z]{2}\d+_/, "._SX600_");
}

export function absoluteGoodreadsUrl(href: string): string {
  if (!href) return "";
  return href.startsWith("http") ? href : `https://www.goodreads.com${href}`;
}

export function yearInBooksUrl(userId: string, year: number): string {
  return `https://www.goodreads.com/user/year_in_books/${year}/${encodeURIComponent(userId)}`;
}

export function configuredUserId(
  configuredId: string | undefined,
  profileUrl: string | undefined,
): string | null {
  if (configuredId?.trim()) return configuredId.trim();
  if (!profileUrl) return null;
  return (
    profileUrl.match(/goodreads\.com\/user\/show\/(\d+)/i)?.[1] ?? null
  );
}

function parseCount(raw: string | undefined): number | undefined {
  if (raw == null) return undefined;
  const n = Number.parseInt(
    raw.replace(/<[^>]+>/g, "").replace(/[^\d]/g, ""),
    10,
  );
  return Number.isFinite(n) ? n : undefined;
}

/** Parse currently-reading cards from the public profile HTML. */
export function parseCurrentlyReadingFromProfile(html: string): GoodreadsBook[] {
  const section = html.match(
    /id=["']currentlyReadingReviews["']([\s\S]*?)(?:id=["'](?:currentlyReadingReviews|updates|friendUpdates)|<\/body>)/i,
  )?.[1];
  if (!section) return [];

  const blocks = section.split(/class=["']Updates\b/i).slice(1);
  const books: GoodreadsBook[] = [];

  for (const block of blocks) {
    const titleMatch = block.match(
      /class=["']bookTitle["'][^>]*href=["']([^"']+)["'][^>]*>([^<]+)</i,
    );
    if (!titleMatch) continue;

    const href = titleMatch[1]!;
    const title = decodeHtmlEntities(titleMatch[2]!);
    const author =
      block.match(
        /class=["']authorName["'][^>]*>([^<]+)</i,
      )?.[1]?.trim() ?? "";
    const image =
      block.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1] ?? "";
    const bookId =
      href.match(/\/book\/show\/(\d+)/i)?.[1] ||
      block.match(/name=["']book_id["'][^>]*value=["'](\d+)["']/i)?.[1];

    // e.g. "(page 47 of 232)" on the progress widget
    const pageProgress = block.match(/\(page\s+(\d+)\s+of\s+(\d+)\)/i);
    const progressPage = pageProgress
      ? Number.parseInt(pageProgress[1]!, 10)
      : undefined;
    const pages = pageProgress
      ? Number.parseInt(pageProgress[2]!, 10)
      : undefined;
    const progressPercentage =
      progressPage && pages && pages > 0
        ? Math.round((progressPage / pages) * 100)
        : undefined;

    const date =
      block.match(
        /class=["'](?:greyText|updatedTimestamp)["'][^>]*>([^<]*\d{4}[^<]*)</i,
      )?.[1]?.trim() || undefined;

    books.push({
      title,
      author: decodeHtmlEntities(author),
      image: upgradeCoverUrl(image),
      link: absoluteGoodreadsUrl(href),
      status: "reading",
      bookId,
      date,
      pages:
        Number.isFinite(pages) && pages! > 0 ? pages : undefined,
      progressPage:
        Number.isFinite(progressPage) && progressPage! > 0
          ? progressPage
          : undefined,
      progressPercentage,
    });
  }

  return books;
}

export function parseShelfCounts(html: string): ShelfCounts | null {
  // Require the profile shelf list item so `shelf=read` does not match `to-read`.
  const countFor = (shelf: string) =>
    html.match(
      new RegExp(
        `userShowPageShelfListItem[^>]*shelf=${shelf}["'][^>]*>[\\s\\S]*?\\((\\d[\\d,]*)\\)`,
        "i",
      ),
    )?.[1];

  const read = countFor("read");
  const currentlyReading = countFor("currently-reading");
  const toRead = countFor("to-read");

  if (!read && !currentlyReading && !toRead) return null;

  const toInt = (value: string | undefined) =>
    value ? Number.parseInt(value.replace(/,/g, ""), 10) : 0;

  return {
    read: toInt(read),
    currentlyReading: toInt(currentlyReading),
    toRead: toInt(toRead),
  };
}

function parseYearInBooksCovers(html: string): YearInBooksBook[] {
  const section = html.match(
    /class=["']bookCovers["']([\s\S]*?)(?:class=["']coverRowBreak["']|<\/div>\s*<\/div>\s*<div class=["']yyibCtaBanner)/i,
  )?.[1];
  if (!section) return [];

  const books: YearInBooksBook[] = [];
  const seen = new Set<string>();

  for (const match of section.matchAll(
    /href=["']([^"']*\/book\/show\/[^"']+)["'][^>]*>\s*<img[^>]+(?:alt|title)=["']([^"']+)["'][^>]*src=["']([^"']+)["']/gi,
  )) {
    const href = match[1]!;
    const alt = decodeHtmlEntities(match[2]!);
    const image = match[3]!;
    const bookId = href.match(/\/book\/show\/(\d+)/i)?.[1];
    const key = bookId || href;
    if (seen.has(key)) continue;
    seen.add(key);

    const by = alt.match(/^(.*?)\s+by\s+(.+)$/);
    const title = (by?.[1] || alt).trim();
    const author = (by?.[2] || "").trim();
    if (!title) continue;

    books.push({
      title,
      author,
      image: upgradeCoverUrl(image),
      link: absoluteGoodreadsUrl(href),
      bookId,
    });
  }

  return books;
}

/**
 * Parse public Year in Books HTML. Returns null when the page is missing
 * or is not a year-in-books document (404, sign-in, empty body).
 * Present-but-zero counts are kept; missing fields are omitted.
 */
export function parseYearInBooks(
  html: string,
  year: number,
): YearInBooksStats | null {
  if (!html) return null;
  if (/<title[^>]*>\s*Page not found\s*</i.test(html)) return null;
  if (/<title[^>]*>\s*Sign in\s*</i.test(html)) return null;

  const isYearPage =
    /heroImageContainer__count/i.test(html) ||
    /yyibHeroBannerTitle/i.test(html) ||
    /Year in Books/i.test(html);
  if (!isYearPage) return null;

  const stats: YearInBooksStats = { year, books: parseYearInBooksCovers(html) };

  const pairRe =
    /heroImageContainer__count["'][^>]*>([\s\S]*?)<\/div>\s*<div class=["']heroImageContainer__countLabel["'][^>]*>([\s\S]*?)<\/div>/gi;

  for (const match of html.matchAll(pairRe)) {
    const value = parseCount(match[1]);
    if (value === undefined) continue;
    const label = decodeHtmlEntities(match[2] || "")
      .toLowerCase()
      .replace(/\s+/g, " ");
    if (label.includes("books read")) stats.booksThisYear = value;
    else if (label.includes("pages read")) stats.pagesRead = value;
  }

  const ratingMatch = html.match(
    /yyibAverageRatingData__pageCount["'][^>]*>\s*([\d.]+)/i,
  );
  if (ratingMatch) {
    const rating = Number.parseFloat(ratingMatch[1]!);
    if (Number.isFinite(rating) && rating > 0) {
      stats.averageRating = Math.round(rating * 100) / 100;
    }
  }

  if (
    stats.booksThisYear === undefined &&
    stats.pagesRead === undefined &&
    stats.averageRating === undefined &&
    stats.books.length === 0
  ) {
    return null;
  }

  return stats;
}

export function buildReadingStats(
  shelfCounts: ShelfCounts | null,
  yearStats: YearInBooksStats | null,
  readingCount = 0,
): GoodreadsReadingStats | undefined {
  const stats: GoodreadsReadingStats = {};

  if (shelfCounts) {
    stats.booksRead = shelfCounts.read;
    stats.currentlyReading = shelfCounts.currentlyReading;
    stats.toRead = shelfCounts.toRead;
  } else if (readingCount > 0) {
    stats.currentlyReading = readingCount;
  }

  if (yearStats?.booksThisYear !== undefined) {
    stats.booksThisYear = yearStats.booksThisYear;
  }
  if (yearStats?.pagesRead !== undefined) {
    stats.pagesRead = yearStats.pagesRead;
  }
  if (yearStats?.averageRating !== undefined) {
    stats.averageRating = yearStats.averageRating;
  }
  // topAuthors is no longer available without the retired shelf RSS.

  if (Object.keys(stats).length === 0) return undefined;
  return stats;
}

export function assembleGoodreadsBook(
  readingItems: GoodreadsBook[],
  shelfCounts: ShelfCounts | null,
  yearStats: YearInBooksStats | null,
): GoodreadsBook | null {
  const finishedFallback = yearStats?.books[0]
    ? ({
        ...yearStats.books[0],
        status: "finished",
      } satisfies GoodreadsBook)
    : undefined;

  const featured = readingItems[0] ?? finishedFallback;
  if (!featured) return null;

  return {
    ...featured,
    stats: buildReadingStats(shelfCounts, yearStats, readingItems.length),
  };
}

export interface GoodreadsHtmlResponse {
  ok: boolean;
  status: number;
  url: string;
  html: string;
}

export async function fetchGoodreadsHtml(
  url: string,
): Promise<GoodreadsHtmlResponse> {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": GOODREADS_BROWSER_UA,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
        Referer: "https://www.goodreads.com/",
      },
      redirect: "follow",
    });
    const html = await response.text();
    return {
      ok: response.ok,
      status: response.status,
      url: response.url,
      html,
    };
  } catch (error) {
    console.warn("[goodreads] fetch failed:", url, error);
    return { ok: false, status: 0, url, html: "" };
  }
}

export async function fetchProfile(
  userId: string,
  profileUrl: string | undefined,
): Promise<{ userId: string; html: string; counts: ShelfCounts | null }> {
  const url =
    profileUrl?.trim() ||
    `https://www.goodreads.com/user/show/${encodeURIComponent(userId)}`;

  const response = await fetchGoodreadsHtml(url);
  if (!response.ok) {
    return { userId, html: "", counts: null };
  }

  const html = response.html;
  const resolvedId =
    response.url.match(/\/user\/show\/(\d+)/i)?.[1] ||
    html.match(/\/review\/list_rss\/(\d+)/i)?.[1] ||
    html.match(/\/user\/show\/(\d+)/i)?.[1] ||
    userId;

  return {
    userId: resolvedId,
    html,
    counts: parseShelfCounts(html),
  };
}
