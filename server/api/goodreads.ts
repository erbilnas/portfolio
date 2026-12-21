import type { GoodreadsBook } from "~/types/current-vibes";
import {
  assembleGoodreadsBook,
  configuredUserId,
  fetchGoodreadsHtml,
  fetchProfile,
  parseCurrentlyReadingFromProfile,
  parseYearInBooks,
  upgradeCoverUrl,
  yearInBooksUrl,
} from "~/server/utils/goodreads";

interface BookPageEnrichment {
  pages?: number;
  averageRating?: number;
  ratingCount?: number;
  genres?: string[];
  bookFormat?: string;
  language?: string;
  image?: string;
}

/** Fill gaps from the public book show page (JSON-LD + genre graph). */
async function enrichFromBookPage(
  bookId: string,
  link?: string,
): Promise<BookPageEnrichment | null> {
  try {
    const url =
      link?.includes("/book/show/")
        ? link
        : `https://www.goodreads.com/book/show/${encodeURIComponent(bookId)}`;
    const response = await fetchGoodreadsHtml(url);
    if (!response.ok) return null;
    const html = response.html;
    // AWS WAF interstitial is tiny and has no book payload
    if (html.length < 8000 || !html.includes("application/ld+json")) {
      return null;
    }

    const enrichment: BookPageEnrichment = {};

    const ldMatch = html.match(
      /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i,
    );
    if (ldMatch) {
      try {
        const data = JSON.parse(ldMatch[1]!) as {
          numberOfPages?: number;
          bookFormat?: string;
          inLanguage?: string;
          image?: string | string[];
          aggregateRating?: {
            ratingValue?: number | string;
            ratingCount?: number | string;
          };
        };
        if (typeof data.numberOfPages === "number" && data.numberOfPages > 0) {
          enrichment.pages = data.numberOfPages;
        }
        if (data.bookFormat) enrichment.bookFormat = String(data.bookFormat);
        if (data.inLanguage) enrichment.language = String(data.inLanguage);
        const ratingValue = Number(data.aggregateRating?.ratingValue);
        if (Number.isFinite(ratingValue) && ratingValue > 0) {
          enrichment.averageRating = Math.round(ratingValue * 100) / 100;
        }
        const ratingCount = Number(data.aggregateRating?.ratingCount);
        if (Number.isFinite(ratingCount) && ratingCount > 0) {
          enrichment.ratingCount = ratingCount;
        }
        const image = Array.isArray(data.image) ? data.image[0] : data.image;
        if (typeof image === "string" && image) {
          enrichment.image = upgradeCoverUrl(image);
        }
      } catch {
        // ignore malformed JSON-LD
      }
    }

    const genres = [
      ...html.matchAll(
        /"__typename"\s*:\s*"BookGenre"\s*,\s*"genre"\s*:\s*\{\s*"__typename"\s*:\s*"Genre"\s*,\s*"name"\s*:\s*"([^"]+)"/g,
      ),
    ]
      .map((m) => m[1]!)
      .filter(Boolean);
    // Dedupe while keeping order
    if (genres.length) {
      enrichment.genres = [...new Set(genres)].slice(0, 6);
    }

    return enrichment;
  } catch (error) {
    console.warn("[goodreads] book page enrich failed:", error);
    return null;
  }
}

function applyEnrichment(book: GoodreadsBook, extra: BookPageEnrichment) {
  if (!book.pages && extra.pages) {
    book.pages = extra.pages;
  }
  if (
    book.progressPage &&
    book.pages &&
    book.pages > 0 &&
    book.progressPercentage === undefined
  ) {
    book.progressPercentage = Math.round(
      (book.progressPage / book.pages) * 100,
    );
  }
  if (extra.averageRating !== undefined) {
    book.averageRating = extra.averageRating;
  }
  if (extra.ratingCount !== undefined) {
    book.ratingCount = extra.ratingCount;
  }
  if (extra.genres?.length) {
    book.genres = extra.genres;
  }
  if (extra.bookFormat) {
    book.bookFormat = extra.bookFormat;
  }
  if (extra.language) {
    book.language = extra.language;
  }
  if (extra.image) {
    book.image = extra.image;
  } else if (book.image) {
    book.image = upgradeCoverUrl(book.image);
  }
}

export default defineCachedEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const appConfig = useAppConfig();
  const envUserId = (config.goodreads as { userId?: string } | undefined)
    ?.userId;
  const profileUrl = (
    appConfig.socialLinks as { goodreads?: string } | undefined
  )?.goodreads;

  const seedId = configuredUserId(envUserId, profileUrl);
  if (!seedId && !profileUrl) {
    return sendJsonNull(event);
  }

  try {
    const year = new Date().getFullYear();
    const profile = await fetchProfile(seedId || "0", profileUrl);
    const userId = profile.userId !== "0" ? profile.userId : seedId;

    const yearResponse = userId
      ? await fetchGoodreadsHtml(yearInBooksUrl(userId, year))
      : null;
    if (yearResponse && !yearResponse.ok) {
      console.warn(
        `[goodreads] Year in Books ${year} unavailable (${yearResponse.status})`,
      );
    }
    const yearStats =
      yearResponse?.ok ? parseYearInBooks(yearResponse.html, year) : null;

    const readingItems = profile.html
      ? parseCurrentlyReadingFromProfile(profile.html)
      : [];

    const featuredBook = assembleGoodreadsBook(
      readingItems,
      profile.counts,
      yearStats,
    );
    if (!featuredBook) {
      return sendJsonNull(event);
    }

    if (featuredBook.bookId) {
      const extra = await enrichFromBookPage(
        featuredBook.bookId,
        featuredBook.link,
      );
      if (extra) applyEnrichment(featuredBook, extra);
      else if (featuredBook.image) {
        featuredBook.image = upgradeCoverUrl(featuredBook.image);
      }
    } else if (featuredBook.image) {
      featuredBook.image = upgradeCoverUrl(featuredBook.image);
    }

    return featuredBook;
  } catch (error) {
    console.error("[goodreads]", error);
    setResponseStatus(event, 500);
    return {
      status: 500,
      message: "Goodreads service is not available at this time",
    };
  }
}, {
  maxAge: 300,
  swr: true,
  name: "api-goodreads",
  getKey: () => "goodreads",
});
