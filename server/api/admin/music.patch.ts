import { requireAdmin } from "../../utils/admin-session";
import {
  isMusicPreferredSource,
  setMusicPreferredSource,
} from "../../utils/site-settings";

export default defineEventHandler(async (event) => {
  requireAdmin(event);

  const body = await readBody<{ preferredSource?: unknown }>(event);
  if (!isMusicPreferredSource(body?.preferredSource)) {
    throw createError({
      statusCode: 400,
      statusMessage: "preferredSource must be youtube_music or spotify",
    });
  }

  const preferredSource = await setMusicPreferredSource(body.preferredSource);
  return { preferredSource };
});
