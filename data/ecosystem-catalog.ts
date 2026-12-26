export type CatalogLocale = "en" | "tr" | "ja";
export type EcosystemCatalogGroup = "guides" | "scripts";

export interface EcosystemCatalogItem {
  id: string;
  group: EcosystemCatalogGroup;
  href: string;
  labels: Record<CatalogLocale, string>;
  descriptions: Record<CatalogLocale, string>;
  keywords: string[];
}

export const HOW2_GUIDES: EcosystemCatalogItem[] = [
  {
    id: "how2-home",
    group: "guides",
    href: "https://how2.erbilnas.com",
    labels: {
      en: "how2 guides",
      tr: "how2 rehberleri",
      ja: "how2ガイド",
    },
    descriptions: {
      en: "Step-by-step setup guides",
      tr: "Adım adım kurulum rehberleri",
      ja: "ステップ別セットアップガイド",
    },
    keywords: [
      "how2",
      "guide",
      "guides",
      "setup",
      "rehber",
      "kurulum",
      "ガイド",
    ],
  },
  {
    id: "how2-jellyfin-nzb",
    group: "guides",
    href: "https://how2.erbilnas.com/jellyfin-nzb",
    labels: {
      en: "Jellyfin + NZB",
      tr: "Jellyfin + NZB",
      ja: "Jellyfin + NZB",
    },
    descriptions: {
      en: "Self-hosted movies and shows with Jellyfin",
      tr: "Jellyfin ile kendi sunucunda film ve dizi",
      ja: "Jellyfinで映画とドラマを自宅サーバーにまとめる",
    },
    keywords: [
      "jellyfin",
      "nzb",
      "nzbget",
      "usenet",
      "radarr",
      "sonarr",
      "ombi",
      "infuse",
      "media",
    ],
  },
  {
    id: "how2-teslamate",
    group: "guides",
    href: "https://how2.erbilnas.com/teslamate",
    labels: {
      en: "TeslaMate",
      tr: "TeslaMate",
      ja: "TeslaMate",
    },
    descriptions: {
      en: "Self-hosted Tesla driving and charging logs",
      tr: "Tesla sürüş ve şarj kayıtlarını kendi sunucunda tut",
      ja: "Teslaの走行と充電ログを自分のサーバーで残す",
    },
    keywords: ["teslamate", "tesla", "grafana", "mqtt", "car", "drive"],
  },
  {
    id: "how2-home-assistant",
    group: "guides",
    href: "https://how2.erbilnas.com/home-assistant",
    labels: {
      en: "Home Assistant",
      tr: "Home Assistant",
      ja: "Home Assistant",
    },
    descriptions: {
      en: "Local smart home automations",
      tr: "Yerel akıllı ev otomasyonları",
      ja: "自宅のスマートホーム自動化",
    },
    keywords: [
      "home assistant",
      "homeassistant",
      "hass",
      "smart home",
      "akıllı ev",
      "automation",
    ],
  },
];

export const SCRIPT_CATALOG: EcosystemCatalogItem[] = [
  {
    id: "script-like-all",
    group: "scripts",
    href: "https://scripts.erbilnas.com/youtube-music/like-all/",
    labels: {
      en: "Like every song in a playlist",
      tr: "Listedeki her şarkıyı beğen",
      ja: "プレイリストの曲をすべて高く評価",
    },
    descriptions: {
      en: "YouTube Music console script",
      tr: "YouTube Music konsol betiği",
      ja: "YouTube Musicのコンソールスクリプト",
    },
    keywords: [
      "youtube music",
      "playlist",
      "like",
      "like all",
      "beğen",
      "çalma listesi",
      "プレイリスト",
    ],
  },
  {
    id: "script-export-playlist",
    group: "scripts",
    href: "https://scripts.erbilnas.com/youtube-music/export-playlist/",
    labels: {
      en: "Export a playlist before it disappears",
      tr: "Kaybolmadan önce çalma listesini dışa aktar",
      ja: "消える前にプレイリストを書き出す",
    },
    descriptions: {
      en: "Download a YouTube Music playlist as CSV and JSON",
      tr: "YouTube Music listesini CSV ve JSON olarak indir",
      ja: "YouTube MusicのプレイリストをCSVとJSONで保存",
    },
    keywords: [
      "youtube music",
      "playlist",
      "export",
      "csv",
      "json",
      "çalma listesi",
      "dışa aktar",
      "プレイリスト",
    ],
  },
  {
    id: "script-store-helper",
    group: "scripts",
    href: "https://scripts.erbilnas.com/games/store-helper/",
    labels: {
      en: "Price, low, and length",
      tr: "Fiyat, dip ve süre",
      ja: "価格、最安、プレイ時間",
    },
    descriptions: {
      en: "Steam and Epic store helper userscript",
      tr: "Steam ve Epic mağaza yardımcısı userscript",
      ja: "SteamとEpic向けストア補助ユーザースクリプト",
    },
    keywords: [
      "steam",
      "epic",
      "price",
      "hltb",
      "howlongtobeat",
      "store",
      "userscript",
      "games",
    ],
  },
  {
    id: "script-backlog",
    group: "scripts",
    href: "https://scripts.erbilnas.com/games/backlog/",
    labels: {
      en: "Export a backlog",
      tr: "Backlog dışa aktar",
      ja: "バックログを書き出す",
    },
    descriptions: {
      en: "HowLongToBeat games list export",
      tr: "HowLongToBeat oyun listesi dışa aktarma",
      ja: "HowLongToBeatのゲーム一覧を書き出す",
    },
    keywords: [
      "hltb",
      "howlongtobeat",
      "backlog",
      "games",
      "export",
      "csv",
    ],
  },
  {
    id: "script-teslamate-monthly",
    group: "scripts",
    href: "https://scripts.erbilnas.com/teslamate/monthly/",
    labels: {
      en: "A month of driving",
      tr: "Bir aylık sürüş",
      ja: "ひと月の走行",
    },
    descriptions: {
      en: "TeslaMate monthly distance, energy, and cost",
      tr: "TeslaMate aylık mesafe, enerji ve maliyet",
      ja: "TeslaMateの月次距離、電力量、費用",
    },
    keywords: [
      "teslamate",
      "tesla",
      "monthly",
      "driving",
      "cli",
      "sürüş",
    ],
  },
  {
    id: "script-export-posts",
    group: "scripts",
    href: "https://scripts.erbilnas.com/x/export-posts/",
    labels: {
      en: "Export visible posts",
      tr: "Görünen gönderileri dışa aktar",
      ja: "表示中の投稿を書き出す",
    },
    descriptions: {
      en: "X bookmarks or profile post export",
      tr: "X yer imleri veya profil gönderilerini dışa aktar",
      ja: "Xのブックマークやプロフィール投稿を書き出す",
    },
    keywords: ["x", "twitter", "posts", "bookmarks", "export", "gönderi"],
  },
  {
    id: "script-stale-repos",
    group: "scripts",
    href: "https://scripts.erbilnas.com/github/stale-repos/",
    labels: {
      en: "Find stale repositories",
      tr: "Durmuş depoları bul",
      ja: "更新が止まったリポジトリを探す",
    },
    descriptions: {
      en: "GitHub audit for repos with no recent push",
      tr: "Uzun süredir push almayan GitHub depolarını tara",
      ja: "最近pushのないGitHubリポジトリを調べる",
    },
    keywords: [
      "github",
      "stale",
      "repos",
      "repositories",
      "gh",
      "audit",
      "depo",
    ],
  },
];

export const ECOSYSTEM_CATALOG: EcosystemCatalogItem[] = [
  ...HOW2_GUIDES,
  ...SCRIPT_CATALOG,
];

export function catalogSearchKeywords(item: EcosystemCatalogItem): string[] {
  return [
    item.id,
    item.href,
    ...Object.values(item.labels),
    ...Object.values(item.descriptions),
    ...item.keywords,
  ];
}
