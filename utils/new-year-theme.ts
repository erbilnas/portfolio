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

function istanbulMonthDay(date: Date): { month: number; day: number } {
  const parts = ISTANBUL_MONTH_DAY.formatToParts(date);
  let month = 0;
  let day = 0;
  for (const part of parts) {
    if (part.type === "month") month = Number(part.value);
    if (part.type === "day") day = Number(part.value);
  }
  return { month, day };
}

/** True from December 15 through January 31 in Europe/Istanbul. */
export function isNewYearSeason(date = new Date()): boolean {
  const { month, day } = istanbulMonthDay(date);
  if (month === 12) return day >= 15;
  if (month === 1) return day <= 31;
  return false;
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
