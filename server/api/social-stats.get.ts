import {
  getCachedSocialStats,
  socialStatsCacheControl,
} from "../utils/social-stats";

export default defineEventHandler(async (event) => {
  const github = useRuntimeConfig().github as
    | { username?: string; token?: string }
    | undefined;

  const payload = await getCachedSocialStats({
    githubUsername: github?.username,
    githubToken: github?.token,
    githubProfileUrl: process.env.GITHUB_PROFILE_URL,
    twitterProfileUrl: process.env.TWITTER_PROFILE_URL,
  });
  setResponseHeader(event, "Cache-Control", socialStatsCacheControl(payload));
  return payload;
});
