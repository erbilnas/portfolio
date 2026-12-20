/** Warm New Year season helpers. Dates are evaluated in Europe/Istanbul. */

export const NEW_YEAR_THEME_STORAGE_KEY = "settings-new-year-theme";

export type NewYearThemeOverride = "auto" | "on" | "off";

const ISTANBUL_MONTH_DAY = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Istanbul",
  month: "numeric",
  day: "numeric",
});

export function isNewYearThemeOverride(
  value: unknown,
): value is NewYearThemeOverride {
  return value === "auto" || value === "on" || value === "off";
}

export function parseNewYearThemeOverride(
  value: unknown,
): NewYearThemeOverride {
  return isNewYearThemeOverride(value) ? value : "auto";
}

function istanbulMonth(date: Date): number {
  const parts = ISTANBUL_MONTH_DAY.formatToParts(date);
  for (const part of parts) {
    if (part.type === "month") return Number(part.value);
  }
  return 0;
}

/** True for all of December and January in Europe/Istanbul. */
export function isNewYearSeason(date = new Date()): boolean {
  const month = istanbulMonth(date);
  return month === 12 || month === 1;
}

export function resolveNewYearTheme(
  override: NewYearThemeOverride,
  date = new Date(),
): boolean {
  switch (override) {
    case "on":
      return true;
    case "off":
      return false;
    case "auto":
      return isNewYearSeason(date);
    default: {
      const exhaustive: never = override;
      return exhaustive;
    }
  }
}
