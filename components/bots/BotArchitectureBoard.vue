<script setup lang="ts">
import {
  BriefcaseBusiness,
  Car,
  ClipboardCheck,
  Code2,
  Database,
  Gamepad2,
  Gauge,
  HeartHandshake,
  House,
  Megaphone,
  Plane,
  ScanSearch,
  ShieldCheck,
  UserRound,
  Wallet,
} from "lucide-vue-next";
import { bots } from "~/constants/bots";
import {
  BOT_CLUSTER_IDS,
  type BotClusterId,
  type BotId,
} from "~/types/bots";
import {
  BOT_GRAPH_EDGES,
  BOT_MEMORY_ID,
  botClusterOf,
  botNeighbors,
  botsInCluster,
  busPath,
  connectorPath,
  edgeTouchesBot,
  getBotById,
  peerRailPath,
} from "~/utils/bots";

const props = defineProps<{
  selectedId: BotId;
  reducedMotion: boolean;
}>();

const emit = defineEmits<{
  select: [id: BotId];
}>();

const { t } = useI18n();
const markerId = useId();

const boardRef = ref<HTMLElement | null>(null);
const boardSize = ref({ width: 0, height: 0 });
const hoveredId = ref<BotId | null>(null);
const anchors = ref<
  Record<
    string,
    {
      x: number;
      y: number;
      top: number;
      bottom: number;
      left: number;
      right: number;
    }
  >
>({});

const focusId = computed(() => hoveredId.value ?? props.selectedId);
const selectedNeighbors = computed(() => new Set(botNeighbors(focusId.value)));

const agentName = (id: BotId) => t(`bots.agents.${id}.name`);
const agentRole = (id: BotId) => t(`bots.agents.${id}.role`);

const BOT_ICONS: Record<BotId, typeof UserRound> = {
  owner: UserRound,
  "chief-of-staff": BriefcaseBusiness,
  "software-engineer": Code2,
  "code-reviewer": ScanSearch,
  "site-reliability-engineer": ShieldCheck,
  "home-assistant": House,
  "tesla-autopilot": Car,
  "travel-agency": Plane,
  "community-manager": Megaphone,
  "family-care": HeartHandshake,
  "game-scout": Gamepad2,
  "finance-manager": Wallet,
  "persistent-bot-memory": Database,
  "bot-advisor": ClipboardCheck,
  "usage-optimizer": Gauge,
};

const nodeTone = (id: BotId) => {
  if (id === "owner" || id === "chief-of-staff") return "leadership";
  if (id === BOT_MEMORY_ID) return "shared";
  return botClusterOf(id) ?? "shared";
};

const measure = () => {
  const board = boardRef.value;
  if (!board) return;
  boardSize.value = { width: board.clientWidth, height: board.clientHeight };
  const next: typeof anchors.value = {};
  for (const node of board.querySelectorAll<HTMLElement>("[data-anchor]")) {
    const key = node.dataset.anchor;
    if (!key) continue;
    const boardBox = board.getBoundingClientRect();
    const rect = node.getBoundingClientRect();
    next[key] = {
      x: rect.left - boardBox.left + rect.width / 2,
      y: rect.top - boardBox.top + rect.height / 2,
      top: rect.top - boardBox.top,
      bottom: rect.bottom - boardBox.top,
      left: rect.left - boardBox.left,
      right: rect.right - boardBox.left,
    };
  }
  anchors.value = next;
};

type DrawnEdge = {
  id: string;
  d: string;
  kind: "command" | "peer" | "memory";
  active: boolean;
};

const touchesFocus = (ids: BotId[]) =>
  ids.includes(focusId.value) || ids.some((id) => selectedNeighbors.value.has(id));

const drawnEdges = computed<DrawnEdge[]>(() => {
  const points = anchors.value;
  const edges: DrawnEdge[] = [];

  const owner = points.owner;
  const chief = points["chief-of-staff"];
  if (owner && chief) {
    edges.push({
      id: "command:owner->chief-of-staff",
      d: connectorPath(
        { x: owner.x, y: owner.bottom },
        { x: chief.x, y: chief.top },
      ),
      kind: "command",
      active: touchesFocus(["owner", "chief-of-staff"]),
    });
  }

  const clusterHubs = BOT_CLUSTER_IDS.map((cluster) => ({
    cluster,
    hub: points[`cluster:${cluster}`],
  })).filter((entry) => entry.hub);

  if (chief && clusterHubs.length > 0) {
    const busY =
      chief.bottom +
      (Math.min(...clusterHubs.map((entry) => entry.hub!.top)) - chief.bottom) *
        0.48;
    for (const { cluster, hub } of clusterHubs) {
      if (!hub) continue;
      const members = botsInCluster(cluster);
      edges.push({
        id: `command:chief-of-staff->${cluster}`,
        d: busPath(
          { x: chief.x, y: chief.bottom },
          { x: hub.x, y: hub.top },
          busY,
        ),
        kind: "command",
        active:
          focusId.value === "chief-of-staff" ||
          members.includes(focusId.value) ||
          members.some((id) => selectedNeighbors.value.has(id)),
      });
    }
  }

  for (const cluster of BOT_CLUSTER_IDS) {
    const hub = points[`cluster:${cluster}`];
    const members = botsInCluster(cluster);
    let previous = hub;
    for (const member of members) {
      const node = points[member];
      if (!previous || !node) continue;
      edges.push({
        id: `command:${cluster}->${member}`,
        d: connectorPath(
          { x: previous.x, y: previous.bottom },
          { x: node.x, y: node.top },
        ),
        kind: "command",
        active:
          focusId.value === member ||
          focusId.value === "chief-of-staff" ||
          selectedNeighbors.value.has(member),
      });
      previous = node;
    }
  }

  for (const edge of BOT_GRAPH_EDGES) {
    if (edge.kind !== "peer") continue;
    const from = points[edge.from];
    const to = points[edge.to];
    if (!from || !to) continue;
    edges.push({
      id: edge.id,
      d: peerRailPath(from, to),
      kind: "peer",
      active: edgeTouchesBot(edge, focusId.value),
    });
  }

  const memory = points[BOT_MEMORY_ID];
  if (memory) {
    const lasts = BOT_CLUSTER_IDS.map((cluster) => {
      const members = botsInCluster(cluster);
      return {
        cluster,
        members,
        last: points[members[members.length - 1] ?? ""],
      };
    }).filter((entry) => entry.last);

    if (lasts.length > 0) {
      const busY =
        Math.max(...lasts.map((entry) => entry.last!.bottom)) +
        (memory.top - Math.max(...lasts.map((entry) => entry.last!.bottom))) *
          0.46;
      for (const { cluster, members, last } of lasts) {
        if (!last) continue;
        edges.push({
          id: `memory:${cluster}->${BOT_MEMORY_ID}`,
          d: busPath(
            { x: last.x, y: last.bottom },
            { x: memory.x, y: memory.top },
            busY,
          ),
          kind: "memory",
          active:
            focusId.value === BOT_MEMORY_ID ||
            members.includes(focusId.value) ||
            focusId.value === "owner" ||
            focusId.value === "chief-of-staff",
        });
      }
    }
  }

  return [...edges.filter((edge) => !edge.active), ...edges.filter((edge) => edge.active)];
});

const nodeState = (id: BotId) => {
  if (props.selectedId === id) return "selected";
  if (hoveredId.value === id) return "hovered";
  if (selectedNeighbors.value.has(id)) return "related";
  return "idle";
};

const setHover = (id: BotId | null) => {
  hoveredId.value = id;
};

let observer: ResizeObserver | null = null;

onMounted(() => {
  measure();
  requestAnimationFrame(() => measure());
  observer = new ResizeObserver(() => measure());
  if (boardRef.value) observer.observe(boardRef.value);
  window.addEventListener("resize", measure);
});

onBeforeUnmount(() => {
  observer?.disconnect();
  window.removeEventListener("resize", measure);
});

watch(
  () => [props.selectedId, boardRef.value] as const,
  async () => {
    await nextTick();
    measure();
  },
);

const owner = getBotById(bots, "owner");
const chief = getBotById(bots, "chief-of-staff");
const memory = getBotById(bots, BOT_MEMORY_ID);

const clusterTone = (cluster: BotClusterId) => cluster;
</script>

<template>
  <div
    ref="boardRef"
    class="bot-board relative w-full overflow-x-clip px-1 sm:px-2"
    :aria-label="t('bots.home.diagramLabel')"
  >
    <svg
      class="bot-board-svg pointer-events-none absolute inset-0 h-full w-full"
      :viewBox="`0 0 ${Math.max(boardSize.width, 1)} ${Math.max(boardSize.height, 1)}`"
      aria-hidden="true"
    >
      <defs>
        <marker
          :id="`${markerId}-arrow`"
          markerWidth="8"
          markerHeight="8"
          refX="6.2"
          refY="4"
          orient="auto"
          markerUnits="strokeWidth"
        >
          <path d="M 0.4 0.6 L 7.2 4 L 0.4 7.4 Z" class="bot-edge-arrow" />
        </marker>
        <marker
          :id="`${markerId}-arrow-active`"
          markerWidth="8"
          markerHeight="8"
          refX="6.2"
          refY="4"
          orient="auto"
          markerUnits="strokeWidth"
        >
          <path d="M 0.4 0.6 L 7.2 4 L 0.4 7.4 Z" class="bot-edge-arrow-active" />
        </marker>
      </defs>
      <path
        v-for="edge in drawnEdges"
        :key="edge.id"
        :d="edge.d"
        fill="none"
        class="bot-edge"
        :class="[
          `bot-edge-${edge.kind}`,
          edge.active ? 'bot-edge-active' : 'bot-edge-idle',
        ]"
        :marker-end="`url(#${markerId}-${edge.active ? 'arrow-active' : 'arrow'})`"
        stroke-linecap="round"
        stroke-linejoin="round"
        :data-bot-edge="edge.id"
        :data-bot-edge-active="edge.active ? 'true' : 'false'"
      />
      <path
        v-for="edge in drawnEdges.filter((item) => item.active && !reducedMotion)"
        :key="`${edge.id}-pulse`"
        :d="edge.d"
        fill="none"
        class="bot-edge-pulse"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>

    <div class="relative z-10 flex flex-col items-center gap-10 md:gap-12">
      <button
        v-if="owner"
        type="button"
        data-anchor="owner"
        data-bot-id="owner"
        class="bot-node bot-node-lead"
        :class="`bot-node-${nodeState('owner')}`"
        :data-tone="nodeTone('owner')"
        :aria-pressed="selectedId === 'owner'"
        @click="emit('select', 'owner')"
        @mouseenter="setHover('owner')"
        @mouseleave="setHover(null)"
        @focus="setHover('owner')"
        @blur="setHover(null)"
      >
        <component :is="BOT_ICONS.owner" class="bot-node-icon" aria-hidden="true" />
        <span class="bot-node-copy">
          <span class="bot-node-name">{{ agentName("owner") }}</span>
          <span class="bot-node-role">{{ t("bots.home.owner") }}</span>
        </span>
      </button>

      <button
        v-if="chief"
        type="button"
        data-anchor="chief-of-staff"
        data-bot-id="chief-of-staff"
        class="bot-node bot-node-lead"
        :class="`bot-node-${nodeState('chief-of-staff')}`"
        :data-tone="nodeTone('chief-of-staff')"
        :aria-pressed="selectedId === 'chief-of-staff'"
        @click="emit('select', 'chief-of-staff')"
        @mouseenter="setHover('chief-of-staff')"
        @mouseleave="setHover(null)"
        @focus="setHover('chief-of-staff')"
        @blur="setHover(null)"
      >
        <component
          :is="BOT_ICONS['chief-of-staff']"
          class="bot-node-icon"
          aria-hidden="true"
        />
        <span class="bot-node-copy">
          <span class="bot-node-name">{{ agentName("chief-of-staff") }}</span>
          <span class="bot-node-role">{{ agentRole("chief-of-staff") }}</span>
        </span>
      </button>

      <div class="grid w-full grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
        <div
          v-for="cluster in BOT_CLUSTER_IDS"
          :key="cluster"
          class="flex min-w-0 flex-col items-center"
        >
          <p
            :data-anchor="`cluster:${cluster}`"
            class="bot-cluster-hub"
            :data-tone="clusterTone(cluster)"
          >
            {{ t(`bots.home.clusters.${cluster}`) }}
          </p>
          <ul class="mt-4 flex w-full flex-col items-stretch gap-2.5">
            <li
              v-for="member in botsInCluster(cluster)"
              :key="member"
              class="min-w-0"
            >
              <button
                type="button"
                :data-anchor="member"
                :data-bot-id="member"
                class="bot-node w-full"
                :class="`bot-node-${nodeState(member)}`"
                :data-tone="nodeTone(member)"
                :aria-pressed="selectedId === member"
                @click="emit('select', member)"
                @mouseenter="setHover(member)"
                @mouseleave="setHover(null)"
                @focus="setHover(member)"
                @blur="setHover(null)"
              >
                <component
                  :is="BOT_ICONS[member]"
                  class="bot-node-icon"
                  aria-hidden="true"
                />
                <span class="bot-node-copy">
                  <span class="bot-node-name">{{ agentName(member) }}</span>
                  <span class="bot-node-role">{{ agentRole(member) }}</span>
                </span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <button
        v-if="memory"
        type="button"
        :data-anchor="BOT_MEMORY_ID"
        data-bot-id="persistent-bot-memory"
        class="bot-node bot-node-memory"
        :class="`bot-node-${nodeState(BOT_MEMORY_ID)}`"
        :data-tone="nodeTone(BOT_MEMORY_ID)"
        :aria-pressed="selectedId === BOT_MEMORY_ID"
        @click="emit('select', BOT_MEMORY_ID)"
        @mouseenter="setHover(BOT_MEMORY_ID)"
        @mouseleave="setHover(null)"
        @focus="setHover(BOT_MEMORY_ID)"
        @blur="setHover(null)"
      >
        <component
          :is="BOT_ICONS['persistent-bot-memory']"
          class="bot-node-icon"
          aria-hidden="true"
        />
        <span class="bot-node-copy">
          <span class="bot-node-name">{{ agentName(BOT_MEMORY_ID) }}</span>
          <span class="bot-node-role">{{ t("bots.home.memory") }}</span>
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.bot-board-svg {
  overflow: visible;
}

.bot-edge {
  stroke: #171717;
  stroke-width: 2;
  opacity: 0.78;
}

.bot-edge-memory {
  stroke-width: 2.15;
}

.bot-edge-peer {
  stroke-width: 1.9;
}

.bot-edge-idle {
  opacity: 0.72;
}

.bot-edge-active {
  stroke: #0a0a0a;
  stroke-width: 2.7;
  opacity: 1;
}

.bot-edge-arrow {
  fill: #171717;
  opacity: 0.86;
}

.bot-edge-arrow-active {
  fill: #0a0a0a;
  opacity: 1;
}

.bot-edge-pulse {
  stroke: #0a0a0a;
  stroke-width: 2.7;
  stroke-dasharray: 7 16;
  opacity: 0.95;
  animation: bot-edge-flow 1.35s linear infinite;
}

:global(.dark) .bot-edge {
  stroke: #f5f5f5;
}

:global(.dark) .bot-edge-active,
:global(.dark) .bot-edge-pulse {
  stroke: #ffffff;
}

:global(.dark) .bot-edge-arrow {
  fill: #f5f5f5;
}

:global(.dark) .bot-edge-arrow-active {
  fill: #ffffff;
}

:global(html[data-secret-theme="retro-crt"]) .bot-edge,
:global(html[data-secret-theme="retro-crt"]) .bot-edge-pulse {
  stroke: hsl(var(--crt-phosphor));
  opacity: 0.92;
}

:global(html[data-secret-theme="retro-crt"]) .bot-edge-active {
  opacity: 1;
  stroke-width: 2.8;
}

:global(html[data-secret-theme="retro-crt"]) .bot-edge-arrow,
:global(html[data-secret-theme="retro-crt"]) .bot-edge-arrow-active {
  fill: hsl(var(--crt-phosphor));
  opacity: 1;
}

.bot-cluster-hub {
  min-height: 2rem;
  padding: 0.3rem 0.7rem;
  border-radius: 999px;
  font-size: 12px;
  letter-spacing: 0.01em;
  color: #404040;
  background: #f4f4f5;
}

.bot-node {
  display: flex;
  min-height: 3.15rem;
  align-items: center;
  gap: 0.7rem;
  padding: 0.55rem 0.8rem;
  text-align: left;
  color: #171717;
  background: #f7f7f8;
  border-radius: 14px;
  box-shadow: inset 3px 0 0 var(--bot-accent, #171717);
  transition:
    background-color 140ms ease,
    color 140ms ease,
    box-shadow 140ms ease;
}

.bot-node:focus-visible {
  outline: none;
  box-shadow:
    inset 3px 0 0 var(--bot-accent, #171717),
    0 0 0 2px #a3a3a3;
}

.bot-node-lead,
.bot-node-memory {
  min-width: min(100%, 18.5rem);
  justify-content: flex-start;
}

.bot-node-icon {
  width: 1.05rem;
  height: 1.05rem;
  flex-shrink: 0;
  color: #404040;
}

.bot-node-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.bot-node-name {
  font-size: 0.92rem;
  line-height: 1.25;
  letter-spacing: -0.02em;
  font-weight: 600;
}

.bot-node-role {
  margin-top: 0.1rem;
  font-size: 0.75rem;
  line-height: 1.3;
  color: #525252;
}

.bot-node-idle {
  color: #262626;
}

.bot-node-related,
.bot-node-hovered {
  background: #eeeeef;
}

.bot-node-selected {
  background: #171717;
  color: #fafafa;
  box-shadow: inset 3px 0 0 #fafafa;
}

.bot-node-selected .bot-node-icon,
.bot-node-selected .bot-node-role {
  color: #e5e5e5;
}

.bot-node[data-tone="leadership"] {
  --bot-accent: #171717;
}
.bot-node[data-tone="management"],
.bot-cluster-hub[data-tone="management"] {
  --bot-accent: #57534e;
}
.bot-node[data-tone="technology"],
.bot-cluster-hub[data-tone="technology"] {
  --bot-accent: #3f3f46;
}
.bot-node[data-tone="finance"],
.bot-cluster-hub[data-tone="finance"] {
  --bot-accent: #854d0e;
}
.bot-node[data-tone="operation"],
.bot-cluster-hub[data-tone="operation"] {
  --bot-accent: #9a3412;
}
.bot-node[data-tone="shared"] {
  --bot-accent: #44403c;
}

:global(.dark) .bot-cluster-hub {
  color: #d4d4d4;
  background: #171717;
}

:global(.dark) .bot-node {
  color: #f5f5f5;
  background: #141414;
}

:global(.dark) .bot-node-icon {
  color: #d4d4d4;
}

:global(.dark) .bot-node-role {
  color: #a3a3a3;
}

:global(.dark) .bot-node-related,
:global(.dark) .bot-node-hovered {
  background: #1c1c1c;
}

:global(.dark) .bot-node-selected {
  background: #f5f5f5;
  color: #0a0a0a;
  box-shadow: inset 3px 0 0 #0a0a0a;
}

:global(.dark) .bot-node-selected .bot-node-icon,
:global(.dark) .bot-node-selected .bot-node-role {
  color: #404040;
}

:global(.dark) .bot-node:focus-visible {
  box-shadow:
    inset 3px 0 0 var(--bot-accent, #f5f5f5),
    0 0 0 2px #737373;
}

:global(html[data-secret-theme="retro-crt"]) .bot-cluster-hub {
  color: hsl(var(--foreground));
  background: hsl(var(--muted));
}

:global(html[data-secret-theme="retro-crt"]) .bot-node {
  color: hsl(var(--foreground));
  background: hsl(var(--card));
  box-shadow: inset 3px 0 0 hsl(var(--crt-phosphor));
}

:global(html[data-secret-theme="retro-crt"]) .bot-node-role,
:global(html[data-secret-theme="retro-crt"]) .bot-node-icon {
  color: hsl(var(--muted-foreground));
}

:global(html[data-secret-theme="retro-crt"]) .bot-node-selected {
  background: hsl(var(--primary));
  color: hsl(var(--primary-foreground));
}

@keyframes bot-edge-flow {
  to {
    stroke-dashoffset: -46;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bot-edge-pulse {
    animation: none;
  }
}
</style>
