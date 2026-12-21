<script setup lang="ts">
import { bots } from "~/constants/bots";
import { BOT_CLUSTER_IDS, type BotId } from "~/types/bots";
import {
  BOT_GRAPH_EDGES,
  BOT_MEMORY_ID,
  botNeighbors,
  botsInCluster,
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

const boardRef = ref<HTMLElement | null>(null);
const boardSize = ref({ width: 0, height: 0 });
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

const selectedNeighbors = computed(() => new Set(botNeighbors(props.selectedId)));

const agentName = (id: BotId) => t(`bots.agents.${id}.name`);
const agentRole = (id: BotId) => t(`bots.agents.${id}.role`);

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
      active:
        props.selectedId === "owner" || props.selectedId === "chief-of-staff",
    });
  }

  for (const cluster of BOT_CLUSTER_IDS) {
    const hub = points[`cluster:${cluster}`];
    if (chief && hub) {
      const clusterActive =
        props.selectedId === "chief-of-staff" ||
        botsInCluster(cluster).includes(props.selectedId);
      edges.push({
        id: `command:chief-of-staff->${cluster}`,
        d: connectorPath(
          { x: chief.x, y: chief.bottom },
          { x: hub.x, y: hub.top },
        ),
        kind: "command",
        active: clusterActive,
      });
    }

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
          props.selectedId === member ||
          props.selectedId === "chief-of-staff" ||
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
      active: edgeTouchesBot(edge, props.selectedId),
    });
  }

  const memory = points[BOT_MEMORY_ID];
  if (memory) {
    for (const cluster of BOT_CLUSTER_IDS) {
      const members = botsInCluster(cluster);
      const last = points[members[members.length - 1] ?? ""];
      if (!last) continue;
      const clusterActive =
        props.selectedId === BOT_MEMORY_ID ||
        members.includes(props.selectedId);
      edges.push({
        id: `memory:${cluster}->${BOT_MEMORY_ID}`,
        d: connectorPath(
          { x: last.x, y: last.bottom },
          { x: memory.x, y: memory.top },
        ),
        kind: "memory",
        active: clusterActive,
      });
    }
  }

  return edges;
});

const nodeState = (id: BotId) => {
  if (props.selectedId === id) return "selected";
  if (selectedNeighbors.value.has(id)) return "related";
  return "idle";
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
</script>

<template>
  <div
    ref="boardRef"
    class="relative w-full overflow-x-clip px-3"
    :aria-label="t('bots.home.diagramLabel')"
  >
    <svg
      class="pointer-events-none absolute inset-0 h-full w-full text-neutral-950 dark:text-white"
      :viewBox="`0 0 ${Math.max(boardSize.width, 1)} ${Math.max(boardSize.height, 1)}`"
      aria-hidden="true"
    >
      <path
        v-for="edge in drawnEdges"
        :key="edge.id"
        :d="edge.d"
        fill="none"
        stroke="currentColor"
        :stroke-width="edge.active ? 1.6 : 1"
        :stroke-dasharray="
          edge.kind === 'memory' ? '3 7' : edge.kind === 'peer' ? '5 5' : undefined
        "
        :class="[
          edge.active ? 'opacity-80' : edge.kind === 'memory' ? 'opacity-20' : 'opacity-30',
          edge.active && !reducedMotion ? 'bot-edge-flow' : '',
        ]"
        stroke-linecap="round"
      />
    </svg>

    <div class="relative z-10 flex flex-col items-center gap-8 md:gap-10">
      <button
        v-if="owner"
        type="button"
        data-anchor="owner"
        class="flex min-h-11 max-w-[16rem] flex-col items-center px-3 py-1 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:focus-visible:ring-neutral-500"
        :aria-pressed="selectedId === 'owner'"
        :data-bot-id="'owner'"
        @click="emit('select', 'owner')"
      >
        <span
          class="text-[15px] tracking-tight md:text-lg"
          :class="
            nodeState('owner') === 'idle'
              ? 'text-neutral-500 dark:text-neutral-400'
              : 'font-medium text-neutral-950 dark:text-white'
          "
        >
          {{ agentName("owner") }}
        </span>
        <span class="mt-0.5 text-[13px] text-neutral-500 dark:text-neutral-400">
          {{ t("bots.home.owner") }}
        </span>
      </button>

      <button
        v-if="chief"
        type="button"
        data-anchor="chief-of-staff"
        class="flex min-h-11 max-w-[18rem] flex-col items-center px-3 py-1 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:focus-visible:ring-neutral-500"
        :aria-pressed="selectedId === 'chief-of-staff'"
        data-bot-id="chief-of-staff"
        @click="emit('select', 'chief-of-staff')"
      >
        <span
          class="text-base tracking-tight md:text-xl"
          :class="
            nodeState('chief-of-staff') === 'idle'
              ? 'text-neutral-600 dark:text-neutral-300'
              : 'font-medium text-neutral-950 dark:text-white'
          "
        >
          {{ agentName("chief-of-staff") }}
        </span>
        <span class="mt-0.5 text-[13px] text-neutral-500 dark:text-neutral-400">
          {{ agentRole("chief-of-staff") }}
        </span>
      </button>

      <div class="grid w-full grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
        <div
          v-for="cluster in BOT_CLUSTER_IDS"
          :key="cluster"
          class="flex min-w-0 flex-col items-center"
        >
          <p
            :data-anchor="`cluster:${cluster}`"
            class="text-[13px] text-neutral-500 dark:text-neutral-400"
          >
            {{ t(`bots.home.clusters.${cluster}`) }}
          </p>
          <ul class="mt-3 flex w-full flex-col items-stretch gap-1">
            <li
              v-for="member in botsInCluster(cluster)"
              :key="member"
              class="min-w-0"
            >
              <button
                type="button"
                :data-anchor="member"
                :data-bot-id="member"
                class="flex min-h-11 w-full flex-col items-center px-2 py-1.5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:focus-visible:ring-neutral-500"
                :aria-pressed="selectedId === member"
                @click="emit('select', member)"
              >
                <span
                  class="text-[14px] leading-snug tracking-tight md:text-[15px]"
                  :class="
                    nodeState(member) === 'idle'
                      ? 'text-neutral-600 dark:text-neutral-300'
                      : nodeState(member) === 'selected'
                        ? 'font-medium text-neutral-950 dark:text-white'
                        : 'text-neutral-800 dark:text-neutral-100'
                  "
                >
                  {{ agentName(member) }}
                </span>
                <span
                  class="mt-0.5 text-[13px] leading-snug text-neutral-500 dark:text-neutral-400"
                >
                  {{ agentRole(member) }}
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
        class="flex min-h-11 max-w-[18rem] flex-col items-center px-3 py-1 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:focus-visible:ring-neutral-500"
        :aria-pressed="selectedId === BOT_MEMORY_ID"
        @click="emit('select', BOT_MEMORY_ID)"
      >
        <span
          class="text-[15px] tracking-tight md:text-lg"
          :class="
            nodeState(BOT_MEMORY_ID) === 'idle'
              ? 'text-neutral-600 dark:text-neutral-300'
              : 'font-medium text-neutral-950 dark:text-white'
          "
        >
          {{ agentName(BOT_MEMORY_ID) }}
        </span>
        <span class="mt-0.5 text-[13px] text-neutral-500 dark:text-neutral-400">
          {{ t("bots.home.memory") }}
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.bot-edge-flow {
  stroke-dasharray: 5 9;
  animation: bot-edge-flow 1.8s linear infinite;
}

@keyframes bot-edge-flow {
  to {
    stroke-dashoffset: -28;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bot-edge-flow {
    animation: none;
  }
}
</style>
