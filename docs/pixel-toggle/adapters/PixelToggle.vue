<script setup lang="ts">
/**
 * Vue 3 entry for PixelToggle. Shares PixelToggleEngine.js + motion-runtime.ts with all other entries.
 * Usage:
 *   <PixelToggle v-model:checked="isDay" @checked-change="onDayChange" />
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { mountPixelToggle } from '../motion-runtime';
import type { PixelToggleHandle } from '../motion-runtime';

const props = withDefaults(
  defineProps<{
    checked?: boolean;
    sound?: boolean;
    reducedMotion?: boolean;
    height?: number;
    ariaLabel?: string;
  }>(),
  {
    checked: false,
    sound: true,
    reducedMotion: undefined,
    height: 540,
    ariaLabel: '切换日间/夜间模式',
  },
);

const emit = defineEmits<{
  (e: 'update:checked', value: boolean): void;
  (e: 'checkedChange', value: boolean): void;
}>();

const host = ref<HTMLDivElement | null>(null);
let handle: PixelToggleHandle | null = null;

const onCheckedChange = (value: boolean) => {
  emit('update:checked', value);
  emit('checkedChange', value);
};

onMounted(() => {
  if (!host.value) return;
  handle = mountPixelToggle(host.value, {
    checked: props.checked,
    sound: props.sound,
    reducedMotion: props.reducedMotion,
    height: props.height,
    ariaLabel: props.ariaLabel,
    onCheckedChange,
  });
});

watch(
  () => [props.checked, props.sound, props.reducedMotion, props.height, props.ariaLabel] as const,
  () => {
    handle?.update({
      checked: props.checked,
      sound: props.sound,
      reducedMotion: props.reducedMotion,
      height: props.height,
      ariaLabel: props.ariaLabel,
      onCheckedChange,
    });
  },
);

onBeforeUnmount(() => {
  handle?.destroy();
  handle = null;
});
</script>

<template>
  <div ref="host" class="pixel-toggle-host" />
</template>