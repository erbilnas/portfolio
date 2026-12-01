import { requireAdmin } from "../../utils/admin-session";
import { getMusicPreferredSource } from "../../utils/site-settings";

export default defineEventHandler(async (event) => {
  requireAdmin(event);

  const preferredSource = await getMusicPreferredSource();
  const { youtubeMusic } = useRuntimeConfig();
  return {
    preferredSource,
    youtubeMusicAuth: youtubeMusicAuthMode(youtubeMusic),
  };
});
