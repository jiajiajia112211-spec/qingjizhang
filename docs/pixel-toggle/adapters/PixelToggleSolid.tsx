/**
 * Solid entry for PixelToggle. Shares PixelToggleEngine.js + motion-runtime.ts.
 * Usage:
 *   <PixelToggleSolid checked={isDay()} onCheckedChange={setIsDay} />
 */
import { createEffect, onCleanup, onMount } from 'solid-js';
import { mountPixelToggle } from '../motion-runtime';
import type { PixelToggleHandle } from '../motion-runtime';

export interface PixelToggleSolidProps {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  sound?: boolean;
  reducedMotion?: boolean;
  height?: number;
  ariaLabel?: string;
}

export function PixelToggleSolid(props: PixelToggleSolidProps) {
  let host!: HTMLDivElement;
  let handle: PixelToggleHandle | null = null;

  const onCheckedChange = (value: boolean) => {
    props.onCheckedChange?.(value);
  };

  const readOptions = () => ({
    checked: props.checked ?? false,
    sound: props.sound ?? true,
    reducedMotion: props.reducedMotion,
    height: props.height ?? 540,
    ariaLabel: props.ariaLabel ?? '切换日间/夜间模式',
    onCheckedChange,
  });

  onMount(() => {
    handle = mountPixelToggle(host, readOptions());
  });

  createEffect(() => {
    // Track reactive props explicitly so updates flow into the shared runtime.
    const next = readOptions();
    void props.checked;
    void props.sound;
    void props.reducedMotion;
    void props.height;
    void props.ariaLabel;
    handle?.update(next);
  });

  onCleanup(() => {
    handle?.destroy();
    handle = null;
  });

  return <div ref={host} class="pixel-toggle-host" />;
}

export default PixelToggleSolid;