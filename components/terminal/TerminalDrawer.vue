<script lang="ts" setup>
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import LiquidGlass from "@/components/ui/liquid-glass/LiquidGlass.vue";
import { CONTACT_EMAIL } from "~/constants/contact";
import { skillCategories } from "~/constants/skills";
import { useTerminalDrawer } from "~/composables/use-terminal-drawer";
import { useTerminalVibes } from "~/composables/use-terminal-vibes";
import {
  historyStep,
  pushHistory,
  runTerminalCommand,
  type TerminalContext,
  type TerminalMessages,
} from "~/utils/terminal";

const { t } = useI18n();
const appConfig = useAppConfig();
const { open, closeTerminalDrawer } = useTerminalDrawer();
const { pending: vibesPending, snapshot: vibes } = useTerminalVibes();

const output = ref<string[]>([]);
const draft = ref("");
const history = ref<string[]>([]);
const historyCursor = ref(-1);
const inputRef = ref<HTMLInputElement | null>(null);
const scrollerRef = ref<HTMLElement | null>(null);

const messages = computed<TerminalMessages>(() => ({
  helpHeader: t("terminal.helpHeader"),
  helpLines: {
    help: t("terminal.commands.help"),
    whoami: t("terminal.commands.whoami"),
    stack: t("terminal.commands.stack"),
    vibes: t("terminal.commands.vibes"),
    contact: t("terminal.commands.contact"),
    clear: t("terminal.commands.clear"),
    exit: t("terminal.commands.exit"),
  },
  unknown: t("terminal.unknown", { command: "{command}" }),
  emptyVibes: t("terminal.emptyVibes"),
  vibesLoading: t("terminal.vibesLoading"),
  labels: {
    coding: t("currentVibes.tabs.github"),
    music: t("currentVibes.tabs.music"),
    gaming: t("currentVibes.tabs.game"),
    reading: t("currentVibes.tabs.reading"),
    watching: t("currentVibes.tabs.trakt"),
    email: t("terminal.email"),
  },
}));

const stack = computed(() =>
  skillCategories.map((category) => ({
    category: t(category.name),
    skills: category.skills.map((skill) => t(skill.name)),
  })),
);

const links = computed(() => {
  const social = appConfig.socialLinks as Record<string, string | undefined>;
  return [
    { label: "GitHub", href: social.github ?? "" },
    { label: "LinkedIn", href: social.linkedin ?? "" },
    { label: "X", href: social.twitter ?? "" },
    { label: "Instagram", href: social.instagram ?? "" },
    { label: "Spotify", href: social.spotify ?? "" },
    { label: "YouTube", href: social.youtube ?? "" },
    { label: "Goodreads", href: social.goodreads ?? "" },
    { label: "Medium", href: social.medium ?? "" },
    { label: "Steam", href: social.steam ?? "" },
    { label: "Twitch", href: social.twitch ?? "" },
  ];
});

const context = computed<TerminalContext>(() => ({
  name: "Erbil Nas",
  role: t("terminal.role"),
  bio: t("aboutMe.lead"),
  stack: stack.value,
  vibes: vibes.value,
  vibesPending: vibesPending.value,
  email: CONTACT_EMAIL,
  links: links.value,
  messages: messages.value,
}));

const scrollToBottom = async () => {
  await nextTick();
  const el = scrollerRef.value;
  if (el) el.scrollTop = el.scrollHeight;
};

const resetSession = () => {
  output.value = [t("terminal.welcome")];
  draft.value = "";
  historyCursor.value = -1;
};

watch(open, async (isOpen) => {
  if (!isOpen) return;
  if (output.value.length === 0) resetSession();
  await nextTick();
  inputRef.value?.focus();
  await scrollToBottom();
});

const submit = async () => {
  const line = draft.value;
  output.value = [...output.value, `> ${line}`];
  history.value = pushHistory(history.value, line);
  historyCursor.value = -1;
  draft.value = "";

  const result = runTerminalCommand(line, context.value);
  if (result.clear) {
    output.value = [];
  } else if (result.lines.length > 0) {
    output.value = [...output.value, ...result.lines];
  }

  if (result.exit) {
    closeTerminalDrawer();
  }

  await scrollToBottom();
};

const onInputKeydown = (event: KeyboardEvent) => {
  if (event.key === "Enter") {
    event.preventDefault();
    void submit();
    return;
  }

  if (event.key === "ArrowUp") {
    event.preventDefault();
    const step = historyStep(history.value, historyCursor.value, "up");
    historyCursor.value = step.cursor;
    draft.value = step.value;
    return;
  }

  if (event.key === "ArrowDown") {
    event.preventDefault();
    const step = historyStep(history.value, historyCursor.value, "down");
    historyCursor.value = step.cursor;
    draft.value = step.value;
  }
};
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent
      side="bottom"
      :show-close="false"
      class="h-[min(32rem,78dvh)] gap-0 border-0 bg-transparent p-3 shadow-none sm:p-4"
    >
      <LiquidGlass
        layout="inline"
        container-class="flex h-full w-full"
        :radius="22"
        :frost="0.16"
        :border="0.05"
        class="h-full w-full"
      >
        <div
          class="flex h-full min-h-0 w-full flex-col bg-white dark:bg-neutral-950"
        >
          <SheetHeader
            class="flex shrink-0 flex-row items-center justify-between space-y-0 border-b border-neutral-950/10 px-4 py-3 text-left dark:border-white/10"
          >
            <SheetTitle class="text-sm font-medium tracking-tight">
              {{ t("terminal.title") }}
            </SheetTitle>
            <SheetDescription class="sr-only">
              {{ t("terminal.description") }}
            </SheetDescription>
            <button
              type="button"
              class="rounded-md px-2 py-1 text-xs text-neutral-500 transition-colors hover:bg-neutral-950/[0.06] hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:text-neutral-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
              @click="closeTerminalDrawer"
            >
              {{ t("common.close") }}
            </button>
          </SheetHeader>

          <div
            ref="scrollerRef"
            class="min-h-0 flex-1 overflow-y-auto px-4 py-3 font-mono text-[13px] leading-6 text-neutral-800 dark:text-neutral-200"
          >
            <p
              v-for="(line, index) in output"
              :key="`${index}-${line}`"
              class="whitespace-pre-wrap break-words"
            >
              {{ line }}
            </p>
          </div>

          <form
            class="flex shrink-0 items-center gap-2 border-t border-neutral-950/10 px-4 py-3 dark:border-white/10"
            @submit.prevent="submit"
          >
            <span
              class="font-mono text-sm text-neutral-500 dark:text-neutral-400"
              aria-hidden="true"
            >&gt;</span>
            <input
              ref="inputRef"
              v-model="draft"
              type="text"
              autocomplete="off"
              spellcheck="false"
              :placeholder="t('terminal.placeholder')"
              :aria-label="t('terminal.inputLabel')"
              class="min-w-0 flex-1 bg-transparent font-mono text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-white dark:placeholder:text-neutral-500"
              @keydown="onInputKeydown"
            >
          </form>
        </div>
      </LiquidGlass>
    </SheetContent>
  </Sheet>
</template>
