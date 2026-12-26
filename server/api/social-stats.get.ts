import {
  SOCIAL_STATS_CACHE_CONTROL,
  getCachedSocialStats,
} from "../utils/social-stats";

export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Cache-Control", SOCIAL_STATS_CACHE_CONTROL);
  const github = useRuntimeConfig().github as
    | { username?: string; token?: string }
    | undefined;

  return getCachedSocialStats({
    githubUsername: github?.username,
    githubToken: github?.token,
    githubProfileUrl: process.env.GITHUB_PROFILE_URL,
    twitterProfileUrl: process.env.TWITTER_PROFILE_URL,
  });
});
