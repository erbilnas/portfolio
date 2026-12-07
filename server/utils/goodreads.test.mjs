import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assembleGoodreadsBook,
  buildReadingStats,
  configuredUserId,
  decodeHtmlEntities,
  parseCurrentlyReadingFromProfile,
  parseShelfCounts,
  parseYearInBooks,
  upgradeCoverUrl,
  yearInBooksUrl,
} from "./goodreads.ts";

const YEAR_FIXTURE = `
<html><head><title>Erbil’s Year in Books</title></head><body>
<div class='heroContent'>
  <div class='herobannerYearText'>2026</div>
  <div class='yyibHeroBannerTitle'>Year in Books</div>
  <div class='heroImageContainer'>
    <div class='heroImageContainer__avatarOrCount'>
      <div class='heroImageContainer__count'>254</div>
      <div class='heroImageContainer__countLabel'>pages read</div>
    </div>
    <div class='heroImageContainer__avatarOrCount'>
      <div class='heroImageContainer__count'>2</div>
      <div class='heroImageContainer__countLabel'>books read</div>
    </div>
  </div>
</div>
<div class='yyibAverageBookLengthData__pageCount'>127</div>
<div id='yyibAverageRatingLabel'>Erbil’s average rating for 2026</div>
<div class='yyibAverageRatingData'>
  <div class='yyibAverageRatingData__pageCount'>3.75</div>
</div>
<div class='coverTitle'>ERBIL’S <span>2026</span> BOOKS</div>
<div class='bookCovers'>
  <span class='doubleSizeCover p0'>
    <a href="/book/show/40182781-uzaktan-kumandal-k-z"><img alt="Uzaktan Kumandalı Kız by James Tiptree Jr." title="Uzaktan Kumandalı Kız by James Tiptree Jr." src="https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1526839582l/40182781.jpg" /></a>
  </span>
  <span class='p2 standardCover'>
    <a href="/book/show/256861346-tuhaf-ev"><img alt="Tuhaf Ev by Uketsu" title="Tuhaf Ev by Uketsu" src="https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1786636771l/256861346._SY475_.jpg" /></a>
  </span>
  <div class='coverRowBreak'></div>
</div>
</body></html>
`;

const PROFILE_FIXTURE = `
<html><head><title>Erbil Nas (erbilnas) - Istanbul, Turkey (429 books)</title></head><body>
<div class="shelfContainer">
  <a class="actionLinkLite userShowPageShelfListItem" href="/review/list/95498986?shelf=to-read">
    to-read&lrm; (151)
  </a>
</div>
<div class="shelfContainer">
  <a class="actionLinkLite userShowPageShelfListItem" href="/review/list/95498986?shelf=currently-reading">
    currently-reading&lrm; (1)
  </a>
</div>
<div class="shelfContainer">
  <a class="actionLinkLite userShowPageShelfListItem" href="/review/list/95498986?shelf=read">
    read&lrm; (276)
  </a>
</div>
<div class="bigBoxContent containerWithHeaderContent" id="currentlyReadingReviews">
  <div class="Updates no_border">
    <div class="firstcol">
      <a title="Tuhaf Resimler" href="/book/show/244237468-tuhaf-resimler"><img alt="Tuhaf Resimler" src="https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1763721365l/244237468._SX98_.jpg" /></a>
    </div>
    <div><a class="bookTitle" href="/book/show/244237468-tuhaf-resimler">Tuhaf Resimler</a></div>
    <div>
      <span class="by smallText">by</span> <a class="authorName" href="/author/show/22929893.Uketsu">Uketsu</a>
    </div>
    <a class="greyText smallText" href="https://www.goodreads.com/user_status/show/1374216748">(page 95 of 232)</a>
    <a class="greyText" href="https://www.goodreads.com/user_status/show/1374216748">Dec 03, 2026 07:10AM</a>
  </div>
</div>
</body></html>
`;

test("parseYearInBooks reads yearly counts and rating, ignoring average length", () => {
  const stats = parseYearInBooks(YEAR_FIXTURE, 2026);
  assert.ok(stats);
  assert.equal(stats.year, 2026);
  assert.equal(stats.booksThisYear, 2);
  assert.equal(stats.pagesRead, 254);
  assert.equal(stats.averageRating, 3.75);
  assert.equal(stats.books.length, 2);
  assert.equal(stats.books[0]?.title, "Uzaktan Kumandalı Kız");
  assert.equal(stats.books[0]?.author, "James Tiptree Jr.");
  assert.equal(stats.books[0]?.bookId, "40182781");
  assert.equal(stats.books[1]?.title, "Tuhaf Ev");
  assert.equal(stats.books[1]?.author, "Uketsu");
});

test("parseYearInBooks keeps a genuine zero books-read count", () => {
  const html = YEAR_FIXTURE.replace(
    "heroImageContainer__count'>2<",
    "heroImageContainer__count'>0<",
  );
  const stats = parseYearInBooks(html, 2026);
  assert.equal(stats?.booksThisYear, 0);
  assert.equal(stats?.pagesRead, 254);
});

test("parseYearInBooks parses comma-formatted counts", () => {
  const html = YEAR_FIXTURE.replace(
    "heroImageContainer__count'>254<",
    "heroImageContainer__count'>1,<wbr>254<",
  );
  const stats = parseYearInBooks(html, 2026);
  assert.equal(stats?.pagesRead, 1254);
});

test("parseYearInBooks returns null for 404 or sign-in pages", () => {
  assert.equal(
    parseYearInBooks("<html><head><title>Page not found</title></head></html>", 2026),
    null,
  );
  assert.equal(
    parseYearInBooks("<html><head><title>Sign in</title></head></html>", 2026),
    null,
  );
  assert.equal(parseYearInBooks("", 2026), null);
  assert.equal(parseYearInBooks("<html><body>unrelated</body></html>", 2026), null);
});

test("parseCurrentlyReadingFromProfile extracts title, progress, and cover upgrade", () => {
  const books = parseCurrentlyReadingFromProfile(PROFILE_FIXTURE);
  assert.equal(books.length, 1);
  const book = books[0];
  assert.equal(book?.title, "Tuhaf Resimler");
  assert.equal(book?.author, "Uketsu");
  assert.equal(book?.status, "reading");
  assert.equal(book?.bookId, "244237468");
  assert.equal(book?.pages, 232);
  assert.equal(book?.progressPage, 95);
  assert.equal(book?.progressPercentage, 41);
  assert.equal(book?.date, "Dec 03, 2026 07:10AM");
  assert.ok(book?.image.includes("._SX600_"));
  assert.equal(
    book?.link,
    "https://www.goodreads.com/book/show/244237468-tuhaf-resimler",
  );
});

test("parseCurrentlyReadingFromProfile returns empty when the section is missing", () => {
  assert.deepEqual(parseCurrentlyReadingFromProfile("<html></html>"), []);
});

test("parseShelfCounts reads exclusive shelves and does not confuse to-read with read", () => {
  const counts = parseShelfCounts(PROFILE_FIXTURE);
  assert.deepEqual(counts, {
    read: 276,
    currentlyReading: 1,
    toRead: 151,
  });
});

test("buildReadingStats omits yearly fields when Year in Books is missing", () => {
  const stats = buildReadingStats(
    { read: 276, currentlyReading: 1, toRead: 151 },
    null,
    1,
  );
  assert.deepEqual(stats, {
    booksRead: 276,
    currentlyReading: 1,
    toRead: 151,
  });
  assert.equal(stats?.booksThisYear, undefined);
  assert.equal(stats?.pagesRead, undefined);
  assert.equal(stats?.averageRating, undefined);
  assert.equal(stats?.topAuthors, undefined);
});

test("buildReadingStats includes a real zero booksThisYear and never invents topAuthors", () => {
  const stats = buildReadingStats(
    { read: 10, currentlyReading: 0, toRead: 0 },
    { year: 2026, booksThisYear: 0, pagesRead: 0, books: [] },
    0,
  );
  assert.equal(stats?.booksThisYear, 0);
  assert.equal(stats?.pagesRead, 0);
  assert.equal(stats?.currentlyReading, 0);
  assert.equal("topAuthors" in (stats ?? {}), false);
});

test("assembleGoodreadsBook prefers currently-reading and attaches yearly stats", () => {
  const reading = parseCurrentlyReadingFromProfile(PROFILE_FIXTURE);
  const year = parseYearInBooks(YEAR_FIXTURE, 2026);
  const book = assembleGoodreadsBook(reading, parseShelfCounts(PROFILE_FIXTURE), year);
  assert.equal(book?.title, "Tuhaf Resimler");
  assert.equal(book?.status, "reading");
  assert.equal(book?.stats?.booksThisYear, 2);
  assert.equal(book?.stats?.pagesRead, 254);
  assert.equal(book?.stats?.averageRating, 3.75);
  assert.equal(book?.stats?.booksRead, 276);
  assert.equal(book?.stats?.topAuthors, undefined);
});

test("assembleGoodreadsBook falls back to a Year in Books title when nothing is in progress", () => {
  const year = parseYearInBooks(YEAR_FIXTURE, 2026);
  const book = assembleGoodreadsBook([], null, year);
  assert.equal(book?.title, "Uzaktan Kumandalı Kız");
  assert.equal(book?.status, "finished");
  assert.equal(book?.stats?.booksThisYear, 2);
});

test("assembleGoodreadsBook returns null when every source is empty", () => {
  assert.equal(assembleGoodreadsBook([], null, null), null);
});

test("configuredUserId prefers an explicit id and parses profile URLs", () => {
  assert.equal(configuredUserId(" 95498986 ", "https://www.goodreads.com/user/show/1-x"), "95498986");
  assert.equal(
    configuredUserId(undefined, "https://www.goodreads.com/user/show/95498986-erbil-nas"),
    "95498986",
  );
  assert.equal(configuredUserId(undefined, "https://www.goodreads.com/erbilnas"), null);
});

test("yearInBooksUrl uses the current year and user id", () => {
  assert.equal(
    yearInBooksUrl("95498986", 2026),
    "https://www.goodreads.com/user/year_in_books/2026/95498986",
  );
});

test("upgradeCoverUrl and entity decoding helpers", () => {
  assert.equal(
    upgradeCoverUrl("https://i.gr-assets.com/x._SX98_.jpg"),
    "https://i.gr-assets.com/x._SX600_.jpg",
  );
  assert.equal(decodeHtmlEntities("to-read&lrm; &amp; books"), "to-read & books");
});
