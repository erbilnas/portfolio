<script lang="ts" setup>
import {
  Dialog,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DialogContent,
  DialogOverlay,
  DialogPortal,
} from "radix-vue";
import LiquidGlass from "@/components/ui/liquid-glass/LiquidGlass.vue";
import { CONTACT_EMAIL } from "~/constants/contact";
import {
  HOW2_GUIDES,
  SCRIPT_CATALOG,
  catalogSearchKeywords,
} from "~/data/ecosystem-catalog";
import { sponsoredApps } from "~/constants/sponsored-apps";
import { useNavbarNavigation } from "~/composables/navbar";
import { useCommandPalette } from "~/composables/use-command-palette";
import { useI18nLocale } from "~/composables/use-i18n-locale";
import { useProjectsData } from "~/composables/use-projects-data";
import { useResumeDrawer } from "~/composables/use-resume-drawer";
import { useSettings } from "~/composables/settings";
import { getPayloadCachedData } from "~/utils/payload-cached-data";
import { useTerminalDrawer } from "~/composables/use-terminal-drawer";
import type { MediumPost } from "~/types/current-vibes";
import type { Locale } from "~/types/i18n";
import type { NavbarSection } from "~/components/navbar/navbar.types";
import {
  TERMINAL_COMMAND_KEYWORDS,
  filterCommands,
  moveActiveIndex,
  type CommandGroup,
  type PaletteCommand,
} from "~/utils/command-palette";
import { useUiSounds } from "~/composables/use-ui-sounds";
import { toast } from "vue-sonner";

interface ActionCommand extends PaletteCommand {
  run: () => void | Promise<void>;
}

const GROUP_ORDER: CommandGroup[] = [
  "sections",
  "projects",
  "guides",
  "scripts",
  "writing",
  "actions",
];

const { t, te } = useI18n();
const { locale, switchLocale } = useI18nLocale();
const { open, closeCommandPalette } = useCommandPalette();
const { openResumeDrawer } = useResumeDrawer();
const { openTerminalDrawer } = useTerminalDrawer();
const { scrollToSection } = useNavbarNavigation();
const { projects } = useProjectsData();
const settings = useSettings();
const sounds = useUiSounds();
const colorMode = useColorMode();

const { data: writingData } = useFetch<
  MediumPost | { status: number; message: string }
>("/api/blog", {
  key: "vibes-blog",
  lazy: true,
  server: false,
  getCachedData: getPayloadCachedData,
});

const query = ref("");
const activeIndex = ref(0);
const inputRef = ref<HTMLInputElement | null>(null);
const listRef = ref<HTMLElement | null>(null);

const localeNames: Record<Locale, string> = {
  en: "English",
  tr: "Türkçe",
  ja: "日本語",
};

const sectionCommands = computed<ActionCommand[]>(() => {
  const sections: Array<{ id: NavbarSection; label: string }> = [
    { id: "welcome", label: t("nav.welcome") },
    { id: "about-me", label: t("nav.aboutMe") },
    { id: "projects", label: t("nav.projects") },
    { id: "skills", label: t("nav.skills") },
    { id: "experience", label: t("nav.experience") },
    { id: "ai-team", label: t("nav.aiTeam") },
    { id: "current-vibes", label: t("nav.currentVibes") },
    { id: "guestbook", label: t("nav.guestbook") },
  ];

  return sections.map((section) => ({
    id: `section-${section.id}`,
    group: "sections" as const,
    label: section.label,
    keywords: [section.id, "jump", "go"],
    run: () => scrollToSection(section.id),
  }));
});

const projectCommands = computed<ActionCommand[]>(() => {
  const shipped = sponsoredApps.map((app) => {
    const nameKey = `projects.apps.${app.id}.name`;
    const taglineKey = `projects.apps.${app.id}.tagline`;
    const label = te(nameKey) ? t(nameKey) : app.id;
    return {
      id: `app-${app.id}`,
      group: "projects" as const,
      label,
      hint: app.year,
      keywords: [
        app.id,
        te(taglineKey) ? t(taglineKey) : "",
        "project",
        "app",
      ],
      run: () => {
        window.open(app.url, "_blank", "noopener,noreferrer");
      },
    };
  });

  const repos = projects.value.map((project) => ({
    id: `repo-${project.key}`,
    group: "projects" as const,
    label: project.name,
    hint: t("projects.openSource"),
    keywords: [project.key, project.description, "github", "repo"],
    run: () => {
      const href = project.visit || project.github || project.glaze;
      if (href) {
        window.open(href, "_blank", "noopener,noreferrer");
        return;
      }
      scrollToSection("projects");
    },
  }));

  return [...shipped, ...repos];
});

const catalogLocale = computed(() => {
  if (locale.value === "tr" || locale.value === "ja") return locale.value;
  return "en" as const;
});

const guideCommands = computed<ActionCommand[]>(() =>
  HOW2_GUIDES.map((item) => ({
    id: item.id,
    group: "guides" as const,
    label: item.labels[catalogLocale.value],
    hint: item.descriptions[catalogLocale.value],
    keywords: catalogSearchKeywords(item),
    run: () => {
      window.open(item.href, "_blank", "noopener,noreferrer");
    },
  })),
);

const scriptCommands = computed<ActionCommand[]>(() =>
  SCRIPT_CATALOG.map((item) => ({
    id: item.id,
    group: "scripts" as const,
    label: item.labels[catalogLocale.value],
    hint: item.descriptions[catalogLocale.value],
    keywords: catalogSearchKeywords(item),
    run: () => {
      window.open(item.href, "_blank", "noopener,noreferrer");
    },
  })),
);

const writingCommands = computed<ActionCommand[]>(() => {
  const payload = writingData.value;
  if (!payload || "status" in payload) return [];

  const items = [
    payload.title
      ? { title: payload.title, link: payload.link }
      : null,
    ...(payload.recent ?? []),
  ].filter(
    (item): item is { title: string; link: string } =>
      Boolean(item?.title && item?.link),
  );

  const seen = new Set<string>();
  return items.flatMap((item) => {
    if (seen.has(item.link)) return [];
    seen.add(item.link);
    return [
      {
        id: `writing-${item.link}`,
        group: "writing" as const,
        label: item.title,
        keywords: ["writing", "article", "blog", "post"],
        run: () => {
          window.open(item.link, "_blank", "noopener,noreferrer");
        },
      },
    ];
  });
});

const actionCommands = computed<ActionCommand[]>(() => {
  const locales: Locale[] = ["en", "tr", "ja"];
  const nextTheme = colorMode.value === "dark" ? "light" : "dark";

  return [
    {
      id: "action-theme",
      group: "actions",
      label: t("commandPalette.toggleTheme"),
      keywords: ["theme", "dark", "light", "mode"],
      hint: nextTheme === "dark" ? t("settings.dark") : t("settings.light"),
      run: () => {
        settings.setTheme(nextTheme);
        sounds.playTheme();
      },
    },
    {
      id: "action-new-year-theme",
      group: "actions",
      label: t("commandPalette.toggleNewYearTheme"),
      keywords: ["new year", "seasonal", "snow", "lights", "holiday"],
      run: () => settings.toggleNewYearTheme(),
    },
    {
      id: "action-ui-sounds",
      group: "actions",
      label: t("commandPalette.toggleUiSounds"),
      keywords: ["sound", "audio", "sfx", "mute", "chime"],
      run: () => settings.toggleUiSounds(),
    },
    ...(settings.retroCrtUnlocked.value
      ? [
          {
            id: "action-retro-crt",
            group: "actions" as const,
            label: t("commandPalette.toggleRetroCrt"),
            keywords: ["retro", "crt", "phosphor", "secret", "theme", "scanline"],
            run: () => settings.toggleRetroCrt(),
          },
        ]
      : []),
    {
      id: "action-live-sky",
      group: "actions",
      label: t("commandPalette.toggleLiveSky"),
      keywords: ["sky", "weather", "atmosphere", "istanbul"],
      hint: settings.liveSkyEnabled.value
        ? t("settings.liveSkyOn")
        : t("settings.liveSkyOff"),
      run: () => settings.toggleLiveSky(),
    },
    ...locales.map((code) => ({
      id: `action-locale-${code}`,
      group: "actions" as const,
      label: t("commandPalette.switchLocale", { language: localeNames[code] }),
      keywords: [
        code,
        "language",
        "locale",
        localeNames[code],
        code === "en" ? "english" : "",
        code === "tr" ? "turkish" : "",
        code === "ja" ? "japanese japan" : "",
      ],
      hint: locale.value === code ? t("commandPalette.current") : undefined,
      run: () => switchLocale(code),
    })),
    {
      id: "action-resume",
      group: "actions",
      label: t("commandPalette.openResume"),
      keywords: ["resume", "cv", "pdf"],
      run: () => openResumeDrawer(),
    },
    {
      id: "action-email",
      group: "actions",
      label: t("commandPalette.copyEmail"),
      keywords: ["email", "contact", CONTACT_EMAIL],
      hint: CONTACT_EMAIL,
      run: async () => {
        try {
          await navigator.clipboard.writeText(CONTACT_EMAIL);
          toast.success(t("commandPalette.emailCopied"));
        } catch {
          toast.error(t("commandPalette.emailCopyFailed"));
        }
      },
    },
    {
      id: "action-terminal",
      group: "actions",
      label: t("commandPalette.openTerminal"),
      keywords: [...TERMINAL_COMMAND_KEYWORDS],
      hint: "`",
      run: () => openTerminalDrawer(),
    },
    {
      id: "action-bots",
      group: "actions",
      label: t("commandPalette.openBots"),
      keywords: ["bots", "agents", "architecture", "team", "my team", "my agent team", "assistants"],
      run: () => navigateTo("/bots"),
    },
  ];
});

const commands = computed<ActionCommand[]>(() => [
  ...sectionCommands.value,
  ...projectCommands.value,
  ...guideCommands.value,
  ...scriptCommands.value,
  ...writingCommands.value,
  ...actionCommands.value,
]);

const filtered = computed(() => filterCommands(commands.value, query.value));

const grouped = computed(() =>
  GROUP_ORDER.map((group) => ({
    group,
    items: filtered.value.filter((command) => command.group === group),
  })).filter((entry) => entry.items.length > 0),
);

const activeCommand = computed(() => filtered.value[activeIndex.value] ?? null);

watch(filtered, () => {
  activeIndex.value = 0;
});

watch(open, async (isOpen) => {
  if (!isOpen) {
    query.value = "";
    activeIndex.value = 0;
    return;
  }
  settings.hydrateUiSounds();
  settings.hydrateRetroCrt();
  settings.hydrateLiveSky();
  await nextTick();
  inputRef.value?.focus();
});

const scrollActiveIntoView = async () => {
  await nextTick();
  const root = listRef.value;
  const active = root?.querySelector<HTMLElement>("[data-active='true']");
  active?.scrollIntoView({ block: "nearest" });
};

const runCommand = async (command: ActionCommand | null) => {
  if (!command) return;
  if (command.id !== "action-theme") sounds.playClick();
  closeCommandPalette();
  await command.run();
};

const onInputKeydown = (event: KeyboardEvent) => {
  if (event.key === "ArrowDown") {
    event.preventDefault();
    activeIndex.value = moveActiveIndex(
      activeIndex.value,
      1,
      filtered.value.length,
    );
    void scrollActiveIntoView();
    return;
  }
  if (event.key === "ArrowUp") {
    event.preventDefault();
    activeIndex.value = moveActiveIndex(
      activeIndex.value,
      -1,
      filtered.value.length,
    );
    void scrollActiveIntoView();
    return;
  }
  if (event.key === "Enter") {
    event.preventDefault();
    void runCommand(activeCommand.value);
  }
};

const flatIndex = (command: ActionCommand) =>
  filtered.value.findIndex((item) => item.id === command.id);
</script>

<template>
  <Dialog v-model:open="open">
    <DialogPortal>
      <DialogOverlay
        class="fixed inset-0 z-[100000] bg-black/40 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 dark:bg-black/60"
      />
      <DialogContent
        class="fixed left-1/2 top-[12vh] z-[100001] w-[min(36rem,calc(100vw-1.5rem))] -translate-x-1/2 overflow-hidden rounded-[22px] border-0 bg-transparent p-0 shadow-none outline-none"
        @open-auto-focus.prevent
      >
      <LiquidGlass
        layout="inline"
        container-class="w-full"
        :radius="22"
        :frost="0.16"
        :border="0.05"
        class="w-full"
      >
        <div class="flex w-full flex-col bg-white dark:bg-neutral-950">
          <DialogTitle class="sr-only">
            {{ t("commandPalette.title") }}
          </DialogTitle>
          <DialogDescription class="sr-only">
            {{ t("commandPalette.description") }}
          </DialogDescription>

          <div class="border-b border-neutral-950/10 px-4 py-3 dark:border-white/10">
            <input
              ref="inputRef"
              v-model="query"
              type="text"
              role="combobox"
              aria-autocomplete="list"
              aria-controls="command-palette-list"
              :aria-expanded="true"
              :aria-activedescendant="
                activeCommand ? `command-${activeCommand.id}` : undefined
              "
              :placeholder="t('commandPalette.placeholder')"
              class="w-full rounded-[12px] bg-white/70 px-1 text-base text-neutral-950 outline-none placeholder:text-neutral-500 dark:bg-white/[0.06] dark:text-white dark:placeholder:text-neutral-400"
              @keydown="onInputKeydown"
            >
          </div>

          <div
            id="command-palette-list"
            ref="listRef"
            role="listbox"
            class="max-h-[min(24rem,60dvh)] overflow-y-auto p-2"
          >
            <p
              v-if="filtered.length === 0"
              class="px-3 py-6 text-center text-sm text-neutral-500 dark:text-neutral-400"
            >
              {{ t("commandPalette.empty") }}
            </p>
            <p
              v-if="filtered.length === 0"
              class="px-3 pb-4 text-center text-xs text-neutral-500 dark:text-neutral-400"
            >
              {{ t("commandPalette.terminalHint") }}
            </p>

            <div
              v-for="entry in grouped"
              :key="entry.group"
              class="mb-2 last:mb-0"
            >
              <p
                class="px-3 pb-1 pt-2 text-xs text-neutral-500 dark:text-neutral-400"
              >
                {{ t(`commandPalette.groups.${entry.group}`) }}
              </p>
              <button
                v-for="command in entry.items"
                :id="`command-${command.id}`"
                :key="command.id"
                type="button"
                role="option"
                :aria-selected="flatIndex(command) === activeIndex"
                :data-active="flatIndex(command) === activeIndex"
                class="flex w-full items-center justify-between gap-3 rounded-[12px] px-3 py-2 text-left text-sm text-neutral-800 transition-colors hover:bg-neutral-950/[0.06] focus-visible:outline-none dark:text-neutral-200 dark:hover:bg-white/[0.08]"
                :class="
                  flatIndex(command) === activeIndex
                    ? 'bg-neutral-950/[0.07] text-neutral-950 dark:bg-white/[0.12] dark:text-white'
                    : ''
                "
                @mouseenter="activeIndex = flatIndex(command)"
                @click="runCommand(command)"
              >
                <span class="min-w-0 truncate font-medium">{{ command.label }}</span>
                <span
                  v-if="command.hint"
                  class="shrink-0 text-xs text-neutral-500 dark:text-neutral-400"
                >
                  {{ command.hint }}
                </span>
              </button>
            </div>
          </div>

          <p
            class="border-t border-neutral-950/10 px-4 py-2 text-xs text-neutral-500 dark:border-white/10 dark:text-neutral-400"
          >
            {{ t("commandPalette.terminalHint") }}
          </p>
        </div>
      </LiquidGlass>
      </DialogContent>
    </DialogPortal>
  </Dialog>
</template>
