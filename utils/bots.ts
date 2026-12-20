import {
  BOT_CATEGORY_IDS,
  BOT_FILTER_IDS,
  BOT_IDS,
  type BotCategoryId,
  type BotFilterId,
  type BotId,
  type BotRecord,
} from "~/types/bots";

function firstQueryValue(value: unknown): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" && raw ? raw : undefined;
}

export function isBotCategoryId(value: string): value is BotCategoryId {
  return (BOT_CATEGORY_IDS as readonly string[]).includes(value);
}

export function isBotFilterId(value: string): value is BotFilterId {
  return (BOT_FILTER_IDS as readonly string[]).includes(value);
}

export function isBotId(value: string): value is BotId {
  return (BOT_IDS as readonly string[]).includes(value);
}

export function filterBots(
  catalog: readonly BotRecord[],
  filter: BotFilterId,
): BotRecord[] {
  if (filter === "all") return [...catalog];
  return catalog.filter((bot) => bot.category === filter);
}

export function getBotById(
  catalog: readonly BotRecord[],
  id: string | null | undefined,
): BotRecord | undefined {
  if (!id) return undefined;
  return catalog.find((bot) => bot.id === id);
}

export function botsInCategory(
  catalog: readonly BotRecord[],
  category: BotCategoryId,
): BotRecord[] {
  return catalog.filter((bot) => bot.category === category);
}

export function resolveSelectedBotId(
  catalog: readonly BotRecord[],
  filter: BotFilterId,
  selectedId: string | null | undefined,
): BotId | null {
  const visible = filterBots(catalog, filter);
  if (visible.length === 0) return null;

  const selected = getBotById(visible, selectedId);
  if (selected) return selected.id;

  const preferred = visible.find((bot) => bot.id === "chief-of-staff");
  return preferred?.id ?? visible[0]?.id ?? null;
}

export function parseBotRouteQuery(query: {
  category?: unknown;
  agent?: unknown;
}): {
  filter: BotFilterId;
  agent: BotId | null;
} {
  const category = firstQueryValue(query.category);
  const agentValue = firstQueryValue(query.agent);
  const agent = agentValue && isBotId(agentValue) ? agentValue : null;
  const filter =
    category && isBotFilterId(category) ? category : ("all" as const);

  return { filter, agent };
}
