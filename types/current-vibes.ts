export type WritingSource = "medium" | "x";

export interface MediumWritingStats {
  postsInFeed: number;
  postsThisYear: number;
  averageReadTime: number;
  topics: string[];
}

export interface MediumRecentPost {
  title: string;
  link: string;
  published_at: string;
  readTime: number;
  source?: WritingSource;
  originalSource?: WritingSource;
}

export interface MediumPost {
  title: string;
  link: string;
  published_at: string;
  description: string;
  categories?: string[];
  readTime?: number;
  source?: WritingSource;
  originalSource?: WritingSource;
  cover?: string;
  stats?: MediumWritingStats;
  recent?: MediumRecentPost[];
}

export interface SingleGameDetail {
  image: string;
  title: string;
  platform: string;
  progress: string;
  description: string;
  storefront: string;
  completion_time: number;
  status: "playing" | "completed";
  genres?: string[];
  gameId?: number;
  /** HowLongToBeat game page. */
  url?: string;
  /** Completion calendar day (`YYYY-MM-DD`) when HLTB recorded one. */
  completedDate?: string;
}

export interface ReleaseByYear {
  label: string;
  count: number;
}

export interface HLTBStats {
  totalHours: number;
  gamesPlayed: number;
  gamesCompleted: number;
  completionRate: number;
  platforms: string[];
  releaseByYear: ReleaseByYear[];
}

export interface GameDetails {
  playing: SingleGameDetail | null;
  last_completed: SingleGameDetail | null;
  stats?: HLTBStats | null;
}

export interface Album {
  name: string;
  image: string;
}

export interface SpotifyRankItem {
  label: string;
  /** Relative weight for bars (usually Spotify popularity 0–100). */
  count: number;
  subtitle?: string;
  popularity?: number;
}

export interface SpotifyStats {
  topArtistsByMonth: SpotifyRankItem[];
  topTracksByMonth?: SpotifyRankItem[];
  topTracksCount?: number;
  topArtistsCount?: number;
  topGenres?: string[];
  /** `history` = aggregated from YouTube Music listening history. */
  timeRange?: "short_term" | "medium_term" | "long_term" | "history";
}

export type MusicSource = "spotify" | "youtube_music";

/** A recently played YouTube Music row, excluding the featured track. */
export interface MusicRecentTrack {
  id?: string;
  name: string;
  artist: string;
  image: string;
  url?: string;
}

/** A track played at least twice in the 30-day YouTube Music log. */
export interface MusicOnRepeatItem {
  label: string;
  subtitle?: string;
  plays: number;
  url?: string;
}

export interface MusicPlayerData {
  album: Album;
  artist: string;
  name: string;
  is_playing: boolean;
  stats?: SpotifyStats;
  /** Direct YouTube Music watch URL when the row has a video id. */
  url?: string;
  recentTracks?: MusicRecentTrack[];
  /** Size of the Liked Music playlist, when the tile reports it. */
  likedSongsCount?: number;
  onRepeat?: MusicOnRepeatItem[];
  /** Plays stored in the 30-day YouTube Music log. */
  trackedPlaysCount?: number;
  /** Which backend supplied the current track. */
  source?: MusicSource;
}

export interface MusicPlayer {
  player: MusicPlayerData;
  preferredSource?: MusicSource;
  is_playing?: boolean;
}

export interface TraktUserWatchStats {
  moviesWatched: number;
  showsWatched: number;
  episodesWatched: number;
  totalMinutes: number;
}

export interface TraktWatchedDetail {
  type: "movie" | "episode";
  title: string;
  subtitle?: string;
  year: number | null;
  image: string;
  ids: { trakt?: number; slug?: string; imdb?: string; tmdb?: number };
  watched_at: string;
  overview?: string;
  tagline?: string;
  rating?: number;
  votes?: number;
  runtime?: number;
  genres?: string[];
  stats?: TraktUserWatchStats;
}

export interface ContributionsByMonth {
  label: string;
  count: number;
}

export interface GitHubTopLanguage {
  label: string;
  count: number;
  percentage: number;
}

export interface GitHubTopRepo {
  label: string;
  count: number;
  url?: string;
}

export interface GitHubStats {
  username: string;
  publicRepos: number;
  totalContributions: number;
  commits: number;
  pullRequests: number;
  issues: number;
  pullRequestReviews?: number;
  reposContributedTo?: number;
  year?: number;
  contributionsByMonth?: ContributionsByMonth[];
  topLanguages?: GitHubTopLanguage[];
  topRepos?: GitHubTopRepo[];
}

export interface GoodreadsReadingStats {
  booksRead?: number;
  booksThisYear?: number;
  currentlyReading?: number;
  toRead?: number;
  averageRating?: number;
  pagesRead?: number;
  topAuthors?: string[];
}

export interface GoodreadsBook {
  title: string;
  author: string;
  image: string;
  link: string;
  status: "reading" | "finished";
  date?: string;
  bookId?: string;
  pages?: number;
  /** Current page while reading (from profile progress). */
  progressPage?: number;
  progressPercentage?: number;
  userRating?: number;
  averageRating?: number;
  ratingCount?: number;
  genres?: string[];
  bookFormat?: string;
  language?: string;
  stats?: GoodreadsReadingStats;
}
