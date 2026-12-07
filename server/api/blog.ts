import xArticlesFile from "../../data/x-articles.json";
import {
  buildWritingPayload,
  mergeWritingItems,
  parseXArticlesFile,
} from "../utils/writing-feed.mjs";

interface MediumFeed {
  url: string;
  title: string;
  link: string;
  author: string;
  description: string;
  image: string;
}

interface MediumItem {
  title: string;
  pubDate: string;
  link: string;
  guid: string;
  author: string;
  thumbnail: string;
  description: string;
  content: string;
  enclosure: Record<string, unknown>;
  categories: string[];
}

interface MediumResponse {
  status: string;
  feed: MediumFeed;
  items: MediumItem[];
}

export interface MediumWritingStats {
  postsInFeed: number;
  postsThisYear: number;
  averageReadTime: number;
  topics: string[];
}

const medium_rss_feed = process.env.RSS2JSON_API_URL;

const getMediumFeed = async (): Promise<MediumResponse> => {
  if (!medium_rss_feed) {
    throw new Error("RSS feed URL is not defined");
  }

  const response = await fetch(medium_rss_feed);

  return response.json();
};

const loadXArticles = () => parseXArticlesFile(xArticlesFile).articles;

export default defineCachedEventHandler(async (event) => {
  const xArticles = loadXArticles();
  let mediumItems: MediumItem[] = [];
  let mediumError: unknown;

  try {
    const feed = await getMediumFeed();
    mediumItems = feed.items ?? [];
  } catch (error) {
    mediumError = error;
  }

  const items = mergeWritingItems(mediumItems, xArticles);
  const payload = buildWritingPayload(items);

  if (!payload) {
    if (mediumError) {
      setResponseStatus(event, 500);
      return {
        status: 500,
        message: "Medium service is not available at this time",
      };
    }
    setResponseStatus(event, 404);
    return {
      status: 404,
      message: "No Medium posts found",
    };
  }

  return payload;
}, {
  maxAge: 300,
  swr: true,
  name: "api-blog",
  getKey: () => "blog",
});
