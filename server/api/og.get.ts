export default defineEventHandler(async (event) => {
  const query = getQuery(event) as Record<string, unknown>;

  try {
    const image = await buildOgImage(query);
    setHeaders(event, image.headers);
    return image.body;
  } catch {
    // Social crawlers should still get a card if rendering fails.
    const fallback = await buildOgImage({ locale: "en", vibe: "0" });
    setHeaders(event, fallback.headers);
    return fallback.body;
  }
});
