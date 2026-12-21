<!--
  Svelte entry for PixelToggle. Shares PixelToggleEngine.js + motion-runtime.ts.
  Usage:
    <PixelToggle bind:checked={isDay} sound={true} height={540} />
-->
<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { mountPixelToggle } from '../motion-runtime';
  import type { PixelToggleHandle } from '../motion-runtime';

  export let checked = false;
  export let sound = true;
  export let reducedMotion: boolean | undefined = undefined;
  export let height = 540;
  export let ariaLabel = '切换日间/夜间模式';

  let host: HTMLDivElement;
  let handle: PixelToggleHandle | null = null;

  const onCheckedChange = (value: boolean) => {
    checked = value;
  };

  $: if (handle) {
    handle.update({
      checked,
      sound,
      reducedMotion,
      height,
      ariaLabel,
      onCheckedChange,
    });
  }

  onMount(() => {
    handle = mountPixelToggle(host, {
      checked,
      sound,
      reducedMotion,
      height,
      ariaLabel,
      onCheckedChange,
    });
  });

  onDestroy(() => {
    handle?.destroy();
    handle = null;
  });
</script>

<div bind:this={host} class="pixel-toggle-host" />