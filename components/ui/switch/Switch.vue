<script setup lang="ts">
import type { SwitchRootEmits, SwitchRootProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import {
  SwitchRoot,
  SwitchThumb,
  useForwardPropsEmits,
} from "reka-ui"
import { cn } from "@/lib/utils"
import GlassLayer from "@/components/ui/liquid-glass/GlassLayer.vue"
import { useLiquidGlass } from "~/composables/use-liquid-glass"

const props = defineProps<SwitchRootProps & { class?: HTMLAttributes["class"] }>()

const emits = defineEmits<SwitchRootEmits>()

const delegatedProps = reactiveOmit(props, "class")

const forwarded = useForwardPropsEmits(delegatedProps, emits)

const { enabled } = useLiquidGlass()
const swelling = ref(false)
let swellTimer = 0

watch(
  () => props.modelValue ?? props.checked,
  () => {
    if (!enabled.value) return
    swelling.value = true
    window.clearTimeout(swellTimer)
    swellTimer = window.setTimeout(() => {
      swelling.value = false
    }, 280)
  },
)

onUnmounted(() => window.clearTimeout(swellTimer))
</script>

<template>
  <SwitchRoot
    v-bind="forwarded"
    :class="cn(
      'peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input',
      props.class,
    )"
  >
    <SwitchThumb
      data-glass-host=""
      :class="cn(
        'pointer-events-none relative isolate block h-5 w-5 rounded-full bg-background ring-0',
        enabled
          ? 'shadow-none transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
          : 'shadow-lg transition-transform',
        swelling && enabled ? 'scale-110' : '',
        'data-[state=checked]:translate-x-5',
      )"
    >
      <GlassLayer
        v-if="enabled"
        material="tinted"
        :swell="true"
        :pull="false"
        trigger="[role='switch']"
      />
      <slot name="thumb" />
    </SwitchThumb>
  </SwitchRoot>
</template>
