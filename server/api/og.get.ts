export default defineEventHandler(async (event) => {
  const query = getQuery(event) as Record<string, unknown>;

  try {
    const image = await buildOgImage(query);
    setHeaders(event, image.headers);
    return image.body;
  } catch (error) {
    console.error("[og] Failed to render social preview image:", error);
    const fallback = await buildOgImage({ locale: "en", vibe: "0" });
    setHeaders(event, fallback.headers);
    return fallback.body;
  }
});
