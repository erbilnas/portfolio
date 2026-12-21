export function readingProgressPercent(book: {
  progressPercentage?: number;
  progressPage?: number;
  pages?: number;
}): number | undefined {
  if (
    typeof book.progressPercentage === "number" &&
    Number.isFinite(book.progressPercentage)
  ) {
    return clampPercent(book.progressPercentage);
  }
  if (
    typeof book.progressPage === "number" &&
    typeof book.pages === "number" &&
    book.pages > 0
  ) {
    return clampPercent((book.progressPage / book.pages) * 100);
  }
  return undefined;
}

/** HLTB `progress` is hours played; `completion_time` is stored in seconds. */
export function gameProgressPercent(
  hoursPlayed: string | number | undefined | null,
  completionSeconds: number | undefined | null,
): number | undefined {
  const hours =
    typeof hoursPlayed === "number"
      ? hoursPlayed
      : typeof hoursPlayed === "string"
        ? Number.parseFloat(hoursPlayed)
        : Number.NaN;
  if (!Number.isFinite(hours) || hours <= 0) return undefined;
  if (
    typeof completionSeconds !== "number" ||
    !Number.isFinite(completionSeconds) ||
    completionSeconds <= 0
  ) {
    return undefined;
  }
  return clampPercent(Math.round((hours / (completionSeconds / 3600)) * 100));
}

export function monthActivityBars(
  months: { label: string; count: number }[] | undefined,
  limit = 8,
): { label: string; count: number; ratio: number }[] {
  if (!months?.length) return [];
  const slice = months.slice(-limit);
  const max = Math.max(...slice.map((month) => month.count), 1);
  return slice.map((month) => ({
    label: month.label,
    count: month.count,
    ratio: month.count / max,
  }));
}

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, value));
}
