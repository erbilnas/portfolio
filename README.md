# My Portfolio

The digital showcase about me, a passionate software engineer with a love for video games, technology, and insightful writing

### Preview Latest Features

- [Visit my playground](https://preview.erbilnas.com/)

### Did You Miss Old Versions?

- [Version 5](https://v5.erbilnas.com/)

### Technology Stack

#### Core Framework

- [Nuxt 4](https://nuxt.com/) - Vue.js meta-framework
- [Vue 3](https://vuejs.org/) - Progressive JavaScript framework
- [TypeScript](https://www.typescriptlang.org/) - Typed JavaScript
- [Vite](https://vitejs.dev/) - Build tool and dev server
- [Nitro](https://nitro.unjs.io/) - Server engine
- [Bun](https://bun.sh/) - Package manager and runtime

#### UI Components & Design System

- [shadcn-vue](https://shadcn-vue.com/) - UI component library
- [Radix Vue](https://www.radix-vue.com/) - Headless UI primitives
- [Inspira UI](https://inspira-ui.com/) - Design system plugins
- [Lucide Vue Next](https://lucide.dev/) - Icon library
- [@nuxt/icon](https://nuxt.com/modules/icon) - Icon system

#### Styling

- [TailwindCSS](https://tailwindcss.com/) - Utility-first CSS framework
- [tailwindcss-animate](https://github.com/jamiebuilds/tailwindcss-animate) - Animation utilities
- [class-variance-authority](https://cva.style/) - Component variant management
- [clsx](https://github.com/lukeed/clsx) - Conditional class names
- [tailwind-merge](https://github.com/dcastil/tailwind-merge) - Merge Tailwind classes

#### State Management & Utilities

- [Pinia](https://pinia.vuejs.org/) - State management
- [VueUse](https://vueuse.org/) - Collection of Vue composition utilities
- [@vueuse/motion](https://motion.vueuse.org/) - Motion utilities for Vue

#### Animation Libraries

- [GSAP](https://gsap.com/) - Animation library
- [motion-v](https://motion-v.com/) - Vue motion library
- [vue-use-spring](https://github.com/praburangki/vue-use-spring) - Spring animations
- [@number-flow/vue](https://number-flow.dev/) - Number animation library

#### Visual Effects

- [canvas-confetti](https://github.com/catdad/canvas-confetti) - Confetti effects
- [cobe](https://github.com/shuding/cobe) - 3D globe visualization

#### Internationalization & Theming

- [@nuxtjs/i18n](https://i18n.nuxtjs.org/) - Internationalization
- [@nuxtjs/color-mode](https://color-mode.nuxtjs.org/) - Dark mode support

#### Image Optimization

- [@nuxt/image](https://image.nuxtjs.org/) - Image optimization module

#### Notifications

- [vue-sonner](https://github.com/wobsoriano/vue-sonner) - Toast notifications

#### APIs & Integrations

- HowLongToBeat - Game completion time data (direct HTTP in `server/api/video-games.ts`)
- Spotify API - Music player integration
- YouTube Music listening history. Set `YOUTUBE_MUSIC_CLIENT_ID`, `YOUTUBE_MUSIC_CLIENT_SECRET`, and `YOUTUBE_MUSIC_REFRESH_TOKEN` (Google Cloud OAuth client type **TVs and Limited Input devices**, YouTube Data API v3 enabled). Mint the refresh token once with `bun scripts/youtube-music-oauth.mjs`. If those three are unset, the server keeps using `YOUTUBE_MUSIC_COOKIE` plus optional `YOUTUBE_MUSIC_DATASYNC_ID` and `YOUTUBE_MUSIC_AUTH_USER`. Admin → Music shows which mode is active. Tokens are not logged. A consent screen left in Testing expires refresh tokens after 7 days; move it to Production for a token that lasts until you revoke it.
- RSS2JSON API - Blog feed parsing
- X Articles (optional) - Daily GitHub Action writes `data/x-articles.json` on `main` from the X API when the `X_BEARER_TOKEN` repo secret is set, then mirrors the same file to `preview` so the branches do not conflict; the writing card merges that file with the Medium feed and collapses republications into one X entry
- GitHub API - Contribution stats (requires `GITHUB_USERNAME` or `GITHUB_PROFILE_URL`; optional `GITHUB_TOKEN` for higher rate limits)

#### Deployment & CI/CD

- [Hetzner Cloud](https://www.hetzner.com/cloud) - VPS hosting
- [Coolify](https://coolify.io/) - Self-hosted deployment platform (Docker-based apps and CI)
- Guestbook notes live in `.data/guestbook`. Wave totals live in `.data/wave`. Mount a Coolify persistent volume at `/app/.data` so rebuilds do not wipe signatures or the wave count. Manage them at `/admin` after GitHub OAuth (create an OAuth App with homepage `NUXT_APP_URL` and callback `{NUXT_APP_URL}/api/admin/auth/callback`). Set `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET`, `ADMIN_SESSION_SECRET`, and either `ADMIN_GITHUB_LOGIN` or `GITHUB_USERNAME` (only that login can sign in).
- [semantic-release](https://semantic-release.gitbook.io/) - Automated version management
