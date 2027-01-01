import {
  BOT_CATEGORY_IDS,
  BOT_CLUSTER_IDS,
  BOT_FILTER_IDS,
  BOT_IDS,
  type BotCategoryId,
  type BotClusterId,
  type BotFilterId,
  type BotGraphEdge,
  type BotId,
  type BotRecord,
} from "~/types/bots";

export const BOT_MEMORY_ID = "persistent-bot-memory" as const satisfies BotId;

/** Gap between a connector tip and the pill/card it points at. */
export const BOT_EDGE_GAP = 6;

export const BOT_CLUSTER_MEMBERS: Record<BotClusterId, readonly BotId[]> = {
  management: [
    "hr",
    "bot-advisor",
    "persistent-bot-memory",
    "usage-optimizer",
    "second-brain",
  ],
  technology: [
    "software-engineer",
    "code-reviewer",
    "site-reliability-engineer",
    "tesla-autopilot",
    "home-assistant",
  ],
  finance: ["finance-manager"],
  operation: [
    "community-manager",
    "family-care",
    "game-scout",
    "travel-agency",
    "health-care",
    "tutor",
  ],
};

const PEER_LINKS: ReadonlyArray<readonly [BotId, BotId]> = [
  ["site-reliability-engineer", "software-engineer"],
  ["software-engineer", "code-reviewer"],
];

function edgeId(kind: BotGraphEdge["kind"], from: BotId, to: BotId): string {
  return `${kind}:${from}->${to}`;
}

function buildBotGraphEdges(): BotGraphEdge[] {
  const edges: BotGraphEdge[] = [
    {
      id: edgeId("command", "owner", "chief-of-staff"),
      from: "owner",
      to: "chief-of-staff",
      kind: "command",
    },
  ];

  for (const cluster of BOT_CLUSTER_IDS) {
    for (const member of BOT_CLUSTER_MEMBERS[cluster]) {
      edges.push({
        id: edgeId("command", "chief-of-staff", member),
        from: "chief-of-staff",
        to: member,
        kind: "command",
      });
    }
  }

  for (const [from, to] of PEER_LINKS) {
    edges.push({
      id: edgeId("peer", from, to),
      from,
      to,
      kind: "peer",
    });
  }

  for (const id of BOT_IDS) {
    if (id === BOT_MEMORY_ID) continue;
    edges.push({
      id: edgeId("memory", id, BOT_MEMORY_ID),
      from: id,
      to: BOT_MEMORY_ID,
      kind: "memory",
    });
  }

  return edges;
}

export const BOT_GRAPH_EDGES: readonly BotGraphEdge[] = buildBotGraphEdges();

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

export function isBotClusterId(value: string): value is BotClusterId {
  return (BOT_CLUSTER_IDS as readonly string[]).includes(value);
}

export function botClusterOf(id: BotId): BotClusterId | null {
  for (const cluster of BOT_CLUSTER_IDS) {
    if (BOT_CLUSTER_MEMBERS[cluster].includes(id)) return cluster;
  }
  return null;
}

export function botsInCluster(cluster: BotClusterId): BotId[] {
  return [...BOT_CLUSTER_MEMBERS[cluster]];
}

export function botNeighbors(id: BotId): BotId[] {
  const neighbors = new Set<BotId>();
  for (const edge of BOT_GRAPH_EDGES) {
    if (edge.from === id) neighbors.add(edge.to);
    if (edge.to === id) neighbors.add(edge.from);
  }
  return BOT_IDS.filter((botId) => neighbors.has(botId));
}

export function edgeTouchesBot(
  edge: BotGraphEdge,
  id: BotId | null | undefined,
): boolean {
  if (!id) return false;
  return edge.from === id || edge.to === id;
}

export function connectorPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
): string {
  const x1 = from.x.toFixed(1);
  const y1 = from.y.toFixed(1);
  const x2 = to.x.toFixed(1);
  const y2 = to.y.toFixed(1);
  if (Math.abs(from.x - to.x) < 1.5) {
    return `M ${x1} ${y1} L ${x2} ${y2}`;
  }
  const midY = ((from.y + to.y) / 2).toFixed(1);
  return `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;
}

export function busPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
  busY: number,
): string {
  const x1 = from.x.toFixed(1);
  const y1 = from.y.toFixed(1);
  const x2 = to.x.toFixed(1);
  const y2 = to.y.toFixed(1);
  const yBus = busY.toFixed(1);
  return `M ${x1} ${y1} L ${x1} ${yBus} L ${x2} ${yBus} L ${x2} ${y2}`;
}

export function busBranchPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
): string {
  return `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} L ${to.x.toFixed(1)} ${from.y.toFixed(1)} L ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
}

export function sideBranchPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
  sideX: number,
): string {
  return `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} L ${sideX.toFixed(1)} ${from.y.toFixed(1)} L ${sideX.toFixed(1)} ${to.y.toFixed(1)} L ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
}

/** Side rail that finishes with a short vertical drop onto the target top. */
export function sideApproachPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
  sideX: number,
  elbow = 12,
): string {
  const approachY = to.y - elbow;
  return `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} L ${sideX.toFixed(1)} ${from.y.toFixed(1)} L ${sideX.toFixed(1)} ${approachY.toFixed(1)} L ${to.x.toFixed(1)} ${approachY.toFixed(1)} L ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
}

export function sideDropPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
  busY: number,
  sideX: number,
): string {
  return `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} L ${from.x.toFixed(1)} ${busY.toFixed(1)} L ${sideX.toFixed(1)} ${busY.toFixed(1)} L ${sideX.toFixed(1)} ${to.y.toFixed(1)} L ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
}

export function sideBusPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
  sideX: number,
  busY: number,
): string {
  return `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} L ${sideX.toFixed(1)} ${from.y.toFixed(1)} L ${sideX.toFixed(1)} ${busY.toFixed(1)} L ${to.x.toFixed(1)} ${busY.toFixed(1)} L ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
}

export function peerRailPath(
  from: { x: number; y: number; left: number; right?: number },
  to: { x: number; y: number; left: number; right?: number },
  side: "left" | "right" = "left",
  gap = 0,
): string {
  if (side === "right") {
    const fromRight = (from.right ?? from.x) + gap;
    const toRight = (to.right ?? to.x) + gap;
    const railX = (Math.max(fromRight, toRight) + 12).toFixed(1);
    return `M ${fromRight.toFixed(1)} ${from.y.toFixed(1)} L ${railX} ${from.y.toFixed(1)} L ${railX} ${to.y.toFixed(1)} L ${toRight.toFixed(1)} ${to.y.toFixed(1)}`;
  }
  const fromLeft = from.left - gap;
  const toLeft = to.left - gap;
  const railX = (Math.min(fromLeft, toLeft) - 12).toFixed(1);
  return `M ${fromLeft.toFixed(1)} ${from.y.toFixed(1)} L ${railX} ${from.y.toFixed(1)} L ${railX} ${to.y.toFixed(1)} L ${toLeft.toFixed(1)} ${to.y.toFixed(1)}`;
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
