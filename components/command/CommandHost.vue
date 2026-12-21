<script lang="ts" setup>
import { useCommandPalette } from "~/composables/use-command-palette";
import { useTerminalDrawer } from "~/composables/use-terminal-drawer";
import { useUiSounds } from "~/composables/use-ui-sounds";
import {
  isPaletteHotkey,
  isTerminalHotkey,
  isTypingTarget,
} from "~/utils/keyboard";
import CommandPalette from "./CommandPalette.vue";
import TerminalDrawer from "@/components/terminal/TerminalDrawer.vue";

const route = useRoute();
const isAdmin = computed(() => route.path.startsWith("/admin"));
const {
  toggleCommandPalette,
  closeCommandPalette,
  open: paletteOpen,
} = useCommandPalette();
const { toggleTerminalDrawer, closeTerminalDrawer, open: terminalOpen } =
  useTerminalDrawer();
const sounds = useUiSounds();

const onKeydown = (event: KeyboardEvent) => {
  if (isAdmin.value) return;

  if (isPaletteHotkey(event)) {
    event.preventDefault();
    closeTerminalDrawer();
    toggleCommandPalette();
    return;
  }

  if (event.key === "Escape") {
    if (paletteOpen.value) {
      closeCommandPalette();
      return;
    }
    if (terminalOpen.value) {
      closeTerminalDrawer();
    }
    return;
  }

  if (!isTerminalHotkey(event)) return;
  if (isTypingTarget(event.target)) return;
  if (paletteOpen.value) return;

  event.preventDefault();
  const opening = !terminalOpen.value;
  toggleTerminalDrawer();
  if (opening) sounds.playClick();
};

watch(paletteOpen, (isOpen, wasOpen) => {
  if (isOpen && !wasOpen) sounds.playPalette();
});

onMounted(() => {
  window.addEventListener("keydown", onKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown);
});
</script>

<template>
  <template v-if="!isAdmin">
    <CommandPalette />
    <TerminalDrawer />
  </template>
</template>
