<script setup lang="ts">
import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentLoadingTask,
} from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const props = defineProps<{
  src: string;
  label: string;
}>();

const emit = defineEmits<{
  fail: [];
}>();

const rootRef = ref<HTMLElement | null>(null);
const pageCount = ref(0);
const failed = ref(false);
let renderToken = 0;
let loadingTask: PDFDocumentLoadingTask | null = null;
let lastWidth = 0;

const renderPages = async () => {
  const root = rootRef.value;
  if (!root || !props.src) return;
  const token = ++renderToken;
  failed.value = false;

  try {
    const width = Math.max(root.clientWidth, 1);
    lastWidth = width;
    await loadingTask?.destroy();
    loadingTask = getDocument({ url: props.src });
    const pdf = await loadingTask.promise;
    if (token !== renderToken) return;
    pageCount.value = pdf.numPages;
    await nextTick();
    if (token !== renderToken) return;

    const canvases = root.querySelectorAll<HTMLCanvasElement>("canvas");
    const ratio = Math.min(window.devicePixelRatio || 1, 2);

    for (let index = 0; index < pdf.numPages; index += 1) {
      const canvas = canvases[index];
      if (!canvas) continue;
      const page = await pdf.getPage(index + 1);
      if (token !== renderToken) return;
      const base = page.getViewport({ scale: 1 });
      const scale = width / base.width;
      const viewport = page.getViewport({ scale: scale * ratio });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = "100%";
      canvas.style.height = "auto";
      const context = canvas.getContext("2d");
      if (!context) continue;
      await page.render({ canvas, canvasContext: context, viewport }).promise;
    }
  } catch {
    if (token !== renderToken) return;
    failed.value = true;
    pageCount.value = 0;
    emit("fail");
  }
};

let observer: ResizeObserver | null = null;

onMounted(() => {
  observer = new ResizeObserver(() => {
    const width = rootRef.value?.clientWidth ?? 0;
    if (Math.abs(width - lastWidth) < 1) return;
    void renderPages();
  });
  if (rootRef.value) observer.observe(rootRef.value);
  void renderPages();
});

onBeforeUnmount(() => {
  renderToken += 1;
  observer?.disconnect();
  void loadingTask?.destroy();
});

watch(
  () => props.src,
  () => {
    void renderPages();
  },
);
</script>

<template>
  <div
    ref="rootRef"
    class="mx-auto flex w-full max-w-full flex-col items-center gap-3"
    :aria-label="label"
  >
    <canvas
      v-for="page in pageCount"
      :key="`${src}-${page}`"
      class="block w-full max-w-full bg-white"
      role="img"
      :aria-label="`${label} ${page}`"
    />
    <p v-if="failed" class="sr-only">{{ label }}</p>
  </div>
</template>
