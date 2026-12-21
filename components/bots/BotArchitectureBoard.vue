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
  BOT_EDGE_GAP,
  BOT_GRAPH_EDGES,
  BOT_MEMORY_ID,
  botClusterOf,
  botNeighbors,
  botsInCluster,
  busBranchPath,
  connectorPath,
  edgeTouchesBot,
  getBotById,
  peerRailPath,
  sideApproachPath,
  sideBusPath,
} from "~/utils/bots";

const props = withDefaults(
  defineProps<{
    selectedId: BotId;
    reducedMotion: boolean;
    showInspector?: boolean;
  }>(),
  { showInspector: false },
);

const emit = defineEmits<{
  select: [id: BotId];
}>();

const { t } = useI18n();
const markerId = useId();

const boardRef = ref<HTMLElement | null>(null);
const scrollRef = ref<HTMLElement | null>(null);
const boardSize = ref({ width: 0, height: 0 });
const canSlide = ref(false);
const isMobileChart = ref(false);
const didCenterMobileChart = ref(false);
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
  const scroller = scrollRef.value;
  canSlide.value = Boolean(
    scroller && scroller.scrollWidth > scroller.clientWidth + 8,
  );
  if (
    scroller &&
    canSlide.value &&
    isMobileChart.value &&
    !didCenterMobileChart.value
  ) {
    scroller.scrollLeft = Math.max(
      0,
      (scroller.scrollWidth - scroller.clientWidth) / 2,
    );
    didCenterMobileChart.value = true;
  }
};

const syncMobileChart = () => {
  isMobileChart.value =
    typeof window !== "undefined" &&
    window.matchMedia("(max-width: 767px)").matches;
  measure();
};

const showSlideHint = computed(
  () => isMobileChart.value && canSlide.value,
);

type DrawnEdge = {
  id: string;
  d: string;
  kind: "command" | "peer" | "memory";
  active: boolean;
  marker: boolean;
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
        { x: owner.x, y: owner.bottom + BOT_EDGE_GAP },
        { x: chief.x, y: chief.top - BOT_EDGE_GAP },
      ),
      kind: "command",
      active: touchesFocus(["owner", "chief-of-staff"]),
      marker: true,
    });
  }

  const clusterHubs = BOT_CLUSTER_IDS.map((cluster) => ({
    cluster,
    hub: points[`cluster:${cluster}`],
  })).filter((entry) => entry.hub);

  const hubTops = clusterHubs.map((entry) => entry.hub!.top);
  const firstRowTop = hubTops.length ? Math.min(...hubTops) : 0;
  const multiRow =
    hubTops.length > 0 && Math.max(...hubTops) - firstRowTop > 24;

  if (chief && clusterHubs.length > 0) {
    const busY = chief.bottom + (firstRowTop - chief.bottom) * 0.48;
    const commandRailX = 12;
    const branchActive = (cluster: BotClusterId) => {
      const members = botsInCluster(cluster);
      return (
        focusId.value === "chief-of-staff" ||
        members.includes(focusId.value) ||
        members.some((id) => selectedNeighbors.value.has(id))
      );
    };
    edges.push({
      id: "command:chief-of-staff->clusters",
      d: connectorPath(
        { x: chief.x, y: chief.bottom + BOT_EDGE_GAP },
        { x: chief.x, y: busY },
      ),
      kind: "command",
      active: clusterHubs.some(({ cluster }) => branchActive(cluster)),
      marker: false,
    });
    for (const { cluster, hub } of clusterHubs) {
      if (!hub) continue;
      const onFirstRow = hub.top - firstRowTop <= 24;
      edges.push({
        id: `command:chief-of-staff->${cluster}`,
        d:
          multiRow && !onFirstRow
            ? sideApproachPath(
                { x: chief.x, y: busY },
                { x: hub.x, y: hub.top - BOT_EDGE_GAP },
                commandRailX,
              )
            : busBranchPath(
                { x: chief.x, y: busY },
                { x: hub.x, y: hub.top - BOT_EDGE_GAP },
              ),
        kind: "command",
        active: branchActive(cluster),
        marker: true,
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
          { x: previous.x, y: previous.bottom + BOT_EDGE_GAP },
          { x: node.x, y: node.top - BOT_EDGE_GAP },
        ),
        kind: "command",
        active:
          focusId.value === member ||
          focusId.value === "chief-of-staff" ||
          selectedNeighbors.value.has(member),
        marker: true,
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
      d: peerRailPath(
        from,
        to,
        boardSize.value.width < 640 ? "right" : "left",
        BOT_EDGE_GAP,
      ),
      kind: "peer",
      active: edgeTouchesBot(edge, focusId.value),
      marker: true,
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
      const lastBottoms = lasts.map((entry) => entry.last!.bottom);
      const lowestLast = Math.max(...lastBottoms);
      const busY = lowestLast + (memory.top - lowestLast) * 0.46;
      const memoryRailX = Math.max(boardSize.value.width - 12, 12);
      const centerXs: number[] = [];
      let sharedMemoryActive = false;
      for (const { cluster, members, last } of lasts) {
        if (!last) continue;
        const needsSideDrop = multiRow;
        const active =
          focusId.value === BOT_MEMORY_ID ||
          members.includes(focusId.value) ||
          focusId.value === "owner" ||
          focusId.value === "chief-of-staff";
        if (!needsSideDrop) {
          centerXs.push(last.x);
          if (active) sharedMemoryActive = true;
        }
        edges.push({
          id: `memory:${cluster}->${BOT_MEMORY_ID}`,
          d: needsSideDrop
            ? sideBusPath(
                { x: last.x, y: last.bottom + BOT_EDGE_GAP },
                { x: memory.x, y: memory.top - BOT_EDGE_GAP },
                memoryRailX,
                busY,
              )
            : connectorPath(
                { x: last.x, y: last.bottom + BOT_EDGE_GAP },
                { x: last.x, y: busY },
              ),
          kind: "memory",
          active,
          marker: needsSideDrop,
        });
      }
      if (centerXs.length > 0) {
        const minX = Math.min(...centerXs, memory.x);
        const maxX = Math.max(...centerXs, memory.x);
        edges.push({
          id: "memory:bus",
          d: `M ${minX.toFixed(1)} ${busY.toFixed(1)} L ${maxX.toFixed(1)} ${busY.toFixed(1)}`,
          kind: "memory",
          active: sharedMemoryActive,
          marker: false,
        });
        edges.push({
          id: "memory:stem",
          d: connectorPath(
            { x: memory.x, y: busY },
            { x: memory.x, y: memory.top - BOT_EDGE_GAP },
          ),
          kind: "memory",
          active: sharedMemoryActive,
          marker: true,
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

const nodeDimmed = (id: BotId) => nodeState(id) === "idle";

const clusterRelated = (cluster: BotClusterId) => {
  if (
    focusId.value === "owner" ||
    focusId.value === "chief-of-staff" ||
    focusId.value === BOT_MEMORY_ID
  ) {
    return true;
  }
  const members = botsInCluster(cluster);
  return (
    members.includes(focusId.value) ||
    members.some((id) => selectedNeighbors.value.has(id))
  );
};

const setHover = (id: BotId | null) => {
  hoveredId.value = id;
};

let observer: ResizeObserver | null = null;

onMounted(() => {
  syncMobileChart();
  requestAnimationFrame(() => measure());
  observer = new ResizeObserver(() => measure());
  if (boardRef.value) observer.observe(boardRef.value);
  if (scrollRef.value) observer.observe(scrollRef.value);
  window.addEventListener("resize", syncMobileChart);
});

onBeforeUnmount(() => {
  observer?.disconnect();
  window.removeEventListener("resize", syncMobileChart);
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
const selectedBot = computed(() => getBotById(bots, props.selectedId));
const inspectorCategory = computed(() => {
  const bot = selectedBot.value;
  if (!bot) return "";
  const cluster = botClusterOf(bot.id);
  if (cluster) return t(`bots.home.clusters.${cluster}`);
  if (bot.id === BOT_MEMORY_ID) return t("bots.home.memory");
  return t(`bots.filters.${bot.category}`);
});

const nodeClass = (id: BotId) => {
  const state = nodeState(id);
  if (state === "selected") {
    return "bg-neutral-950 text-white dark:bg-white dark:text-neutral-950";
  }
  if (state === "related" || state === "hovered") {
    return "bg-neutral-100 text-neutral-950 dark:bg-neutral-800 dark:text-white";
  }
  return "bg-neutral-50 text-neutral-950 dark:bg-neutral-900 dark:text-white";
};
</script>

<template>
  <div class="bot-board-shell relative w-full min-w-0">
    <p
      v-if="showSlideHint"
      class="mb-2 flex items-center justify-end gap-1 text-xs text-neutral-500 md:hidden dark:text-neutral-400"
    >
      <span>{{ t("bots.home.slideToView") }}</span>
      <span aria-hidden="true">→</span>
    </p>
    <div
      ref="scrollRef"
      class="bot-board-scroll"
    >
  <div
    ref="boardRef"
    class="bot-board relative w-full overflow-visible px-7 sm:px-8"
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
          markerWidth="6"
          markerHeight="6"
          refX="5.4"
          refY="3"
          orient="auto"
          markerUnits="userSpaceOnUse"
        >
          <path
            d="M 0.5 0.55 L 5.5 3 L 0.5 5.45 Z"
            class="fill-neutral-900 dark:fill-neutral-100"
          />
        </marker>
        <marker
          :id="`${markerId}-arrow-active`"
          markerWidth="6"
          markerHeight="6"
          refX="5.4"
          refY="3"
          orient="auto"
          markerUnits="userSpaceOnUse"
        >
          <path
            d="M 0.5 0.55 L 5.5 3 L 0.5 5.45 Z"
            class="fill-neutral-950 dark:fill-white"
          />
        </marker>
      </defs>
      <path
        v-for="edge in drawnEdges"
        :key="edge.id"
        :d="edge.d"
        fill="none"
        class="bot-edge stroke-neutral-900 dark:stroke-neutral-100"
        :class="[
          edge.kind === 'memory' ? 'bot-edge-memory' : edge.kind === 'peer' ? 'bot-edge-peer' : 'bot-edge-command',
          edge.active
            ? 'bot-edge-active stroke-neutral-950 opacity-100 dark:stroke-white'
            : 'bot-edge-dim opacity-[0.22]',
        ]"
        stroke-dasharray="6 5"
        :marker-end="edge.marker ? `url(#${markerId}-${edge.active ? 'arrow-active' : 'arrow'})` : undefined"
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
        class="bot-edge-pulse stroke-neutral-950 dark:stroke-white"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>

    <div class="bot-board-stack relative z-10 flex flex-col items-center gap-10 md:gap-12">
      <button
        v-if="owner"
        type="button"
        data-anchor="owner"
        data-bot-id="owner"
        class="bot-node bot-node-lead"
        :class="[nodeClass('owner'), nodeDimmed('owner') ? 'bot-node-dim' : '']"
        :aria-pressed="selectedId === 'owner'"
        @click="emit('select', 'owner')"
        @mouseenter="setHover('owner')"
        @mouseleave="setHover(null)"
        @focus="setHover('owner')"
        @blur="setHover(null)"
      >
        <component
          :is="BOT_ICONS.owner"
          class="bot-node-icon text-neutral-700 dark:text-neutral-200"
          aria-hidden="true"
        />
        <span class="bot-node-copy">
          <span class="bot-node-name">{{ agentName("owner") }}</span>
          <span class="bot-node-role text-neutral-600 dark:text-neutral-300">{{ t("bots.home.owner") }}</span>
        </span>
      </button>

      <button
        v-if="chief"
        type="button"
        data-anchor="chief-of-staff"
        data-bot-id="chief-of-staff"
        class="bot-node bot-node-lead"
        :class="[nodeClass('chief-of-staff'), nodeDimmed('chief-of-staff') ? 'bot-node-dim' : '']"
        :aria-pressed="selectedId === 'chief-of-staff'"
        @click="emit('select', 'chief-of-staff')"
        @mouseenter="setHover('chief-of-staff')"
        @mouseleave="setHover(null)"
        @focus="setHover('chief-of-staff')"
        @blur="setHover(null)"
      >
        <component
          :is="BOT_ICONS['chief-of-staff']"
          class="bot-node-icon text-neutral-700 dark:text-neutral-200"
          aria-hidden="true"
        />
        <span class="bot-node-copy">
          <span class="bot-node-name">{{ agentName("chief-of-staff") }}</span>
          <span class="bot-node-role text-neutral-600 dark:text-neutral-300">{{ agentRole("chief-of-staff") }}</span>
        </span>
      </button>

      <div class="bot-clusters grid w-full grid-cols-1 gap-12 sm:grid-cols-2 sm:gap-10 lg:grid-cols-4 lg:gap-10">
        <div
          v-for="cluster in BOT_CLUSTER_IDS"
          :key="cluster"
          class="flex min-w-0 flex-col items-center"
        >
          <p
            :data-anchor="`cluster:${cluster}`"
            class="bot-cluster-hub bg-neutral-50 text-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
            :class="clusterRelated(cluster) ? '' : 'bot-node-dim'"
          >
            {{ t(`bots.home.clusters.${cluster}`) }}
          </p>
          <ul class="mt-7 flex w-full flex-col items-stretch gap-6">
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
                :class="[nodeClass(member), nodeDimmed(member) ? 'bot-node-dim' : '']"
                :aria-pressed="selectedId === member"
                @click="emit('select', member)"
                @mouseenter="setHover(member)"
                @mouseleave="setHover(null)"
                @focus="setHover(member)"
                @blur="setHover(null)"
              >
                <component
                  :is="BOT_ICONS[member]"
                  class="bot-node-icon text-neutral-700 dark:text-neutral-200"
                  aria-hidden="true"
                />
                <span class="bot-node-copy">
                  <span class="bot-node-name">{{ agentName(member) }}</span>
                  <span class="bot-node-role text-neutral-600 dark:text-neutral-300">{{ agentRole(member) }}</span>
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
        :class="[nodeClass(BOT_MEMORY_ID), nodeDimmed(BOT_MEMORY_ID) ? 'bot-node-dim' : '']"
        :aria-pressed="selectedId === BOT_MEMORY_ID"
        @click="emit('select', BOT_MEMORY_ID)"
        @mouseenter="setHover(BOT_MEMORY_ID)"
        @mouseleave="setHover(null)"
        @focus="setHover(BOT_MEMORY_ID)"
        @blur="setHover(null)"
      >
        <component
          :is="BOT_ICONS['persistent-bot-memory']"
          class="bot-node-icon text-neutral-700 dark:text-neutral-200"
          aria-hidden="true"
        />
        <span class="bot-node-copy">
          <span class="bot-node-name">{{ agentName(BOT_MEMORY_ID) }}</span>
          <span class="bot-node-role text-neutral-600 dark:text-neutral-300">{{ t("bots.home.memory") }}</span>
        </span>
      </button>
    </div>
  </div>
    </div>

    <div
      v-if="showInspector && selectedBot"
      class="bot-inspector mt-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
      data-bot-inspector
    >
      <div class="min-w-0">
        <p class="text-[13px] text-neutral-500 dark:text-neutral-400">
          {{ inspectorCategory }}
        </p>
        <p class="mt-0.5 text-sm font-medium text-neutral-950 dark:text-white">
          {{ agentName(selectedBot.id) }}
          <span class="font-normal text-neutral-500 dark:text-neutral-400">
            · {{ agentRole(selectedBot.id) }}
          </span>
        </p>
        <p class="mt-1 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
          {{ t(`bots.agents.${selectedBot.id}.responsibility`) }}
        </p>
      </div>
      <NuxtLink
        :to="{ path: '/bots', query: { agent: selectedBot.id } }"
        class="shrink-0 text-sm text-neutral-700 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:text-neutral-300 dark:hover:text-white dark:focus-visible:ring-neutral-500"
      >
        {{ t("bots.home.openAgent") }}
      </NuxtLink>
    </div>
  </div>
</template>

<style scoped>
.bot-board-svg {
  overflow: visible;
}

.bot-edge-command {
  stroke-width: 2;
}

.bot-edge-peer {
  stroke-width: 1.9;
}

.bot-edge-memory {
  stroke-width: 2.15;
}

.bot-edge-active {
  stroke-width: 2.7;
}

.bot-edge-pulse {
  stroke-width: 2.7;
  stroke-dasharray: 7 16;
  opacity: 0.95;
  animation: bot-edge-flow 1.35s linear infinite;
}

.bot-cluster-hub {
  min-height: 2rem;
  padding: 0.3rem 0.7rem;
  border-radius: 999px;
  font-size: 12px;
  letter-spacing: 0.01em;
}

.bot-node {
  display: flex;
  min-height: 3.15rem;
  align-items: center;
  gap: 0.55rem;
  padding: 0.5rem 0.65rem;
  text-align: left;
  border-radius: 14px;
  transition:
    background-color 140ms ease,
    color 140ms ease,
    opacity 140ms ease;
}

.bot-node:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px #a3a3a3;
}

.bot-node-dim,
.bot-cluster-hub.bot-node-dim {
  opacity: 0.34;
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
}

.bot-node-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.bot-node-name {
  font-size: 0.86rem;
  line-height: 1.25;
  letter-spacing: -0.02em;
  font-weight: 600;
  text-wrap: pretty;
}

.bot-node-role {
  margin-top: 0.1rem;
  font-size: 0.75rem;
  line-height: 1.3;
}

.bot-node[aria-pressed="true"] .bot-node-icon,
.bot-node[aria-pressed="true"] .bot-node-role {
  color: inherit;
  opacity: 0.82;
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

.bot-board-scroll {
  width: 100%;
}

@media (max-width: 767px) {
  .bot-board-scroll {
    overflow-x: auto;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior-x: contain;
    touch-action: pan-x pan-y;
    scroll-snap-type: x proximity;
    scrollbar-width: thin;
  }

  .bot-board {
    width: max-content;
    min-width: 46rem;
    padding-left: 1rem;
    padding-right: 1rem;
  }

  .bot-board-stack {
    gap: 1.15rem;
  }

  .bot-clusters {
    display: flex;
    width: max-content;
    gap: 0.7rem;
  }

  .bot-clusters > div {
    width: 10.5rem;
    flex-shrink: 0;
    scroll-snap-align: start;
  }

  .bot-clusters ul {
    margin-top: 0.7rem;
    gap: 0.45rem;
  }

  .bot-cluster-hub {
    min-height: 1.6rem;
    padding: 0.2rem 0.55rem;
    font-size: 11px;
  }

  .bot-node {
    min-height: 2.55rem;
    gap: 0.4rem;
    padding: 0.35rem 0.5rem;
    border-radius: 12px;
  }

  .bot-node-lead,
  .bot-node-memory {
    min-width: min(100%, 14.5rem);
  }

  .bot-node-icon {
    width: 0.9rem;
    height: 0.9rem;
  }

  .bot-node-name {
    font-size: 0.78rem;
  }

  .bot-node-role {
    font-size: 0.68rem;
  }

  .bot-edge-command,
  .bot-edge-peer,
  .bot-edge-memory {
    stroke-width: 1.45;
  }

  .bot-edge-active,
  .bot-edge-pulse {
    stroke-width: 1.9;
  }
}
</style>

<style>
html[data-secret-theme="retro-crt"] .bot-edge,
html[data-secret-theme="retro-crt"] .bot-edge-pulse {
  stroke: hsl(var(--crt-phosphor));
}

html[data-secret-theme="retro-crt"] .bot-edge-dim {
  opacity: 0.28;
}

html[data-secret-theme="retro-crt"] .bot-edge-active,
html[data-secret-theme="retro-crt"] .bot-edge-pulse {
  opacity: 1;
}

html[data-secret-theme="retro-crt"] .bot-board .fill-neutral-900,
html[data-secret-theme="retro-crt"] .bot-board .fill-neutral-950 {
  fill: hsl(var(--crt-phosphor));
}

html[data-secret-theme="retro-crt"] .bot-cluster-hub,
html[data-secret-theme="retro-crt"] .bot-node {
  color: hsl(var(--foreground));
  background: hsl(var(--card));
}

html[data-secret-theme="retro-crt"] .bot-node-role,
html[data-secret-theme="retro-crt"] .bot-node-icon {
  color: hsl(var(--muted-foreground));
}

html[data-secret-theme="retro-crt"] .bot-node[aria-pressed="true"] {
  background: hsl(var(--primary));
  color: hsl(var(--primary-foreground));
}
</style>
