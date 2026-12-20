/** Istanbul wall-clock helpers. Turkey stays on UTC+3 year-round. */

export const ISTANBUL_TIME_ZONE = "Europe/Istanbul";

const LOCALE_TAGS: Record<string, string> = {
  en: "en-GB",
  tr: "tr-TR",
  ja: "ja-JP",
};

export function localeTag(locale: string): string {
  return LOCALE_TAGS[locale] ?? "en-GB";
}

export function formatIstanbulClock(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(localeTag(locale), {
    timeZone: ISTANBUL_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

export function formatIstanbulDate(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(localeTag(locale), {
    timeZone: ISTANBUL_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function istanbulHour(date: Date): number {
  const hour = new Intl.DateTimeFormat("en-GB", {
    timeZone: ISTANBUL_TIME_ZONE,
    hour: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return Number.parseInt(hour, 10);
}
