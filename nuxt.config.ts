import { parseTravelPlaces } from "./utils/parse-travel-places";

const isPreview = process.env.NUXT_PREVIEW === "true";

const appConfig = {
  socialLinks: {
    linkedin: process.env.LINKEDIN_PROFILE_URL,
    spotify: process.env.SPOTIFY_PROFILE_URL,
    github: process.env.GITHUB_PROFILE_URL,
    howlongtobeat: process.env.HLTB_PROFILE_URL,
    twitter: process.env.TWITTER_PROFILE_URL,
    instagram: process.env.INSTAGRAM_PROFILE_URL,
    goodreads: process.env.GOODREADS_PROFILE_URL,
    steam: process.env.STEAM_PROFILE_URL,
    twitch: process.env.TWITCH_PROFILE_URL,
    youtube: process.env.YOUTUBE_PROFILE_URL,
    youtubeMusic:
      process.env.YOUTUBE_MUSIC_PROFILE_URL || process.env.YOUTUBE_PROFILE_URL,
    medium: process.env.MEDIUM_PROFILE_URL,
    trakt: process.env.TRAKT_PROFILE_URL,
  },
  maps: {
    placesBeen: process.env.PLACES_BEEN_URL,
    countriesVisited: process.env.COUNTRIES_VISITED_COUNT,
    citiesVisited: process.env.CITIES_VISITED_COUNT,
    // TRAVEL_PLACES: JSON array of { id, name, lat, lng, country?, highlighted? }
    // highlighted: true → listed under Highlighted stops (globe still uses all places)
    places: parseTravelPlaces(process.env.TRAVEL_PLACES),
  },
  flippingWords: process.env.FLIPPING_WORDS,

  version: process.env.npm_package_version || "Unknown",
  resumePdfUrl: process.env.RESUME_PDF_URL,
};

const runtimeConfig = {
  public: {
    showErrorsInPreview: isPreview,
    siteUrl: process.env.NUXT_APP_URL || "https://erbilnas.com",
    siteDescription:
      process.env.NUXT_APP_DESCRIPTION ||
      "The digital showcase about me, a passionate software engineer with a love for video games, technology, and insightful writing.",
  },
  howlongtobeat: {
    api:
      process.env.HOWLONGTOBEAT_API_URL ||
      "https://howlongtobeat.com/api/user/82755/games/list",
    statsApi:
      process.env.HOWLONGTOBEAT_STATS_API_URL ||
      (process.env.HOWLONGTOBEAT_API_URL
        ? process.env.HOWLONGTOBEAT_API_URL.replace("/games/list", "/stats")
        : "https://howlongtobeat.com/api/user/82755/stats"),
    username:
      process.env.HLTB_USERNAME ||
      process.env.HLTB_PROFILE_URL?.match(
        /howlongtobeat\.com\/user\/([^/?#]+)/i,
      )?.[1] ||
      "mentalmynx",
  },
  rss2json: {
    api: process.env.RSS2JSON_API_URL,
  },
  spotify: {
    token_api: process.env.SPOTIFY_TOKEN_API_URL,
    player_api: process.env.SPOTIFY_PLAYER_API_URL,
    refresh_token: process.env.SPOTIFY_REFRESH_TOKEN,
    client_token: process.env.SPOTIFY_CLIENT_TOKEN,
  },
  youtubeMusic: {
    cookie: process.env.YOUTUBE_MUSIC_COOKIE,
    authUser: process.env.YOUTUBE_MUSIC_AUTH_USER || "0",
    // Optional full ytcfg DATASYNC_ID (`user||` or `delegated||user`); skips homepage scrape.
    datasyncId: process.env.YOUTUBE_MUSIC_DATASYNC_ID,
    // Google OAuth (TVs and Limited Input devices). Preferred over the cookie when all three are set.
    clientId: process.env.YOUTUBE_MUSIC_CLIENT_ID,
    clientSecret: process.env.YOUTUBE_MUSIC_CLIENT_SECRET,
    refreshToken: process.env.YOUTUBE_MUSIC_REFRESH_TOKEN,
  },
  lifetime_stats: {
    birthday: process.env.MY_BIRTHDAY_DATE,
    first_work_experience: process.env.FIRST_WORK_EXPERIENCE_DATE,
  },
  trakt: {
    clientId: process.env.TRAKT_CLIENT_ID,
    clientSecret: process.env.TRAKT_CLIENT_SECRET,
    username: process.env.TRAKT_USERNAME,
    tmdbApiKey: process.env.TMDB_API_KEY,
  },
  github: {
    username: process.env.GITHUB_USERNAME,
    token: process.env.GITHUB_TOKEN,
  },
  admin: {
    githubClientId: process.env.GITHUB_OAUTH_CLIENT_ID || "",
    githubClientSecret: process.env.GITHUB_OAUTH_CLIENT_SECRET || "",
    sessionSecret: process.env.ADMIN_SESSION_SECRET || "",
    allowedLogin: process.env.ADMIN_GITHUB_LOGIN || "",
  },
  goodreads: {
    // Numeric id preferred (profile → …/user/show/12345-…). Vanity profile
    // URLs are resolved at request time in server/api/goodreads.ts.
    userId:
      process.env.GOODREADS_USER_ID ||
      process.env.GOODREADS_PROFILE_URL?.match(
        /goodreads\.com\/user\/show\/(\d+)/i,
      )?.[1],
  },
};

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  // Keep the Nuxt 3 root layout (`app.vue`, `pages/`, …) instead of moving into `app/`.
  srcDir: ".",
  /** Only register `.vue` files; `components/ui` comes from shadcn `addComponent` only. */
  components: [
    {
      path: "~/components",
      extensions: [".vue"],
      ignore: ["**/ui/**"],
    },
  ],
  css: ["~/assets/css/retro-crt.css"],
  modules: [
    "@nuxt/image",
    "@nuxtjs/tailwindcss",
    "shadcn-nuxt",
    /** Runs after shadcn-nuxt: drop its raw `components/ui` dir scan (keeps `addComponent` from `index.ts` only). */
    function shadcnUiDirDedupe(_options, nuxt) {
      nuxt.hook("components:dirs", (dirs) => {
        for (let i = dirs.length - 1; i >= 0; i--) {
          const entry = dirs[i];
          if (!entry || typeof entry !== "object" || !("path" in entry)) {
            continue;
          }
          const p = String((entry as { path: string }).path).replace(/\\/g, "/");
          if (p.endsWith("/components/ui")) {
            dirs.splice(i, 1);
          }
        }
      });
    },
    "@nuxtjs/color-mode",
    "@vueuse/motion/nuxt",
    "@nuxt/icon",
    "@nuxtjs/i18n",
    "@nuxtjs/sitemap",
  ],
  site: {
    url: process.env.NUXT_APP_URL || "https://erbilnas.com",
  },
  sitemap: {
    exclude: ["/admin", "/admin/**"],
  },
  appConfig,
  runtimeConfig,
  app: {
    head: {
      title: process.env.NUXT_APP_TITLE,
      htmlAttrs: {
        lang: "en", // Will be updated dynamically by i18n plugin
      },
      meta: [
        { charset: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { name: "format-detection", content: "telephone=no" },
        {
          name: "description",
          content:
            process.env.NUXT_APP_DESCRIPTION ||
            "The digital showcase about me, a passionate software engineer with a love for video games, technology, and insightful writing.",
        },
        {
          name: "keywords",
          content:
            "Erbil Nas, Software Engineer, Web Development, Full Stack Developer, Portfolio, Video Games, Technology, Writing, Frontend Developer, Digital Showcase, Personal Website",
        },
        { name: "author", content: "Erbil Nas" },
        {
          property: "og:title",
          content: process.env.NUXT_APP_TITLE || "Erbil Nas",
        },
        {
          property: "og:description",
          content:
            process.env.NUXT_APP_DESCRIPTION ||
            "The digital showcase about me, a passionate software engineer with a love for video games, technology, and insightful writing.",
        },
        { property: "og:type", content: "website" },
        { property: "og:url", content: process.env.NUXT_APP_URL },
        {
          property: "og:image",
          content: `${process.env.NUXT_APP_URL || "https://erbilnas.com"}/api/og?locale=en`,
        },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:type", content: "image/png" },
        {
          property: "og:image:alt",
          content: "Erbil Nas, Senior Software Engineer, erbilnas.com",
        },
        {
          property: "og:site_name",
          content: process.env.NUXT_APP_TITLE || "Erbil Nas",
        },
        { name: "twitter:card", content: "summary_large_image" },
        {
          name: "twitter:title",
          content: process.env.NUXT_APP_TITLE || "Erbil Nas",
        },
        {
          name: "twitter:description",
          content:
            process.env.NUXT_APP_DESCRIPTION ||
            "The digital showcase about me, a passionate software engineer with a love for video games, technology, and insightful writing.",
        },
        {
          name: "twitter:image",
          content: `${process.env.NUXT_APP_URL || "https://erbilnas.com"}/api/og?locale=en`,
        },
        {
          name: "twitter:image:alt",
          content: "Erbil Nas, Senior Software Engineer, erbilnas.com",
        },
      ],
      link: [
        { rel: "icon", type: "image/x-icon", href: "/favicon.ico" },
        { rel: "canonical", href: process.env.NUXT_APP_URL },
      ],
    },
  },
  devtools: {
    enabled: true,
  },
  // Logging: Verbose in preview/development, silent in production
  logLevel:
    isPreview || process.env.NODE_ENV !== "production" ? "verbose" : "silent",
  // Enable sourcemaps in preview/development for readable stack traces
  sourcemap: {
    server: isPreview || process.env.NODE_ENV !== "production",
    client: isPreview || process.env.NODE_ENV !== "production",
  },
  nitro: {
    externals: {
      // Native Chrome-TLS client. Bundling it drops the platform binary.
      external: ["impit", "sharp"],
    },
    logLevel:
      isPreview || process.env.NODE_ENV !== "production" ? "verbose" : "silent",
    sourceMap: isPreview || process.env.NODE_ENV !== "production",
    experimental: {
      wasm: true,
    },
    storage: {
      guestbook: {
        driver: "fs",
        base: process.env.GUESTBOOK_DATA_DIR || "./.data/guestbook",
      },
      "site-settings": {
        driver: "fs",
        base: process.env.SITE_SETTINGS_DATA_DIR || "./.data/site-settings",
      },
      wave: {
        driver: "fs",
        base: process.env.WAVE_DATA_DIR || "./.data/wave",
      },
    },
  },
  // Enable Vue error handling
  vue: {
    compilerOptions: {
      isCustomElement: (tag) => tag.startsWith("nuxt"),
    },
  },
  // Better error pages
  experimental: {
    watcher: "chokidar",
  },
  routeRules: {
    "/": { swr: 60 },
    "/resume": { redirect: "/?resume=1" },
  },
  compatibilityDate: "2025-01-02",
  image: {
    domains: ["conceptnest.com.tr"],
    format: ["webp"],
    quality: 80,
  },
  shadcn: {
    prefix: "",
    componentDir: "./components/ui",
  },
  colorMode: {
    classSuffix: "",
    preference: "system",
  },
  i18n: {
    locales: [
      { code: "en", iso: "en-US", name: "English", file: "en.json" },
      { code: "tr", iso: "tr-TR", name: "Türkçe", file: "tr.json" },
      { code: "ja", iso: "ja-JP", name: "日本語", file: "ja.json" },
    ],
    langDir: "./locales",
    defaultLocale: "en",
    strategy: "no_prefix",
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: "i18n_redirected",
      redirectOn: "root",
      alwaysRedirect: false,
    },
  },
  vite: {
    build: {
      sourcemap: isPreview || process.env.NODE_ENV !== "production",
      minify: "esbuild",
      rollupOptions: {
        output: {
          sourcemapExcludeSources: false,
          sourcemapPathTransform: (relativeSourcePath) => {
            return relativeSourcePath;
          },
        },
      },
    },
    logLevel:
      isPreview || process.env.NODE_ENV !== "production" ? "info" : "silent",
  },
});
