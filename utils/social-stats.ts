export interface SocialStatValue {
  count: number;
  kind: "followers";
}

export interface SocialStatsPayload {
  github?: SocialStatValue | null;
  x?: SocialStatValue | null;
}

const COUNT_PLATFORMS = new Set(["github", "x"]);

export function formatCompactCount(
  count: number,
  locale: string,
): string {
  return new Intl.NumberFormat(locale, {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(count);
}

export function formatSocialHoverLabel(options: {
  platformLabel: string;
  stat: SocialStatValue | null | undefined;
  locale: string;
  followersLabel: string;
}): string {
  const { platformLabel, stat } = options;
  if (!stat || !Number.isFinite(stat.count) || stat.count < 0) {
    return platformLabel;
  }
  return `${platformLabel} · ${formatCompactCount(stat.count, options.locale)} ${options.followersLabel}`;
}

export function socialStatForPrimary(
  stats: SocialStatsPayload | null | undefined,
  platform: string,
  isPrimary: boolean,
): SocialStatValue | null {
  if (!isPrimary || !stats || !COUNT_PLATFORMS.has(platform)) return null;
  const value = stats[platform as "github" | "x"];
  if (!value || typeof value.count !== "number") return null;
  return value;
}
