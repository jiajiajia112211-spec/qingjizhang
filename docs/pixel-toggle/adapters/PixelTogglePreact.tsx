/**
 * Preact entry for PixelToggle. Shares PixelToggleEngine.js + motion-runtime.ts.
 * Usage:
 *   <PixelTogglePreact checked={isDay} onCheckedChange={setIsDay} />
 */
import { useEffect, useRef } from 'preact/hooks';
import type { JSX } from 'preact';
import { mountPixelToggle } from '../motion-runtime';
import type { PixelToggleHandle } from '../motion-runtime';

export interface PixelTogglePreactProps {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  sound?: boolean;
  reducedMotion?: boolean;
  height?: number;
  ariaLabel?: string;
  class?: string;
  style?: JSX.CSSProperties;
}

export function PixelTogglePreact({
  checked = false,
  onCheckedChange,
  sound = true,
  reducedMotion,
  height = 540,
  ariaLabel = '切换日间/夜间模式',
  class: className,
  style,
}: PixelTogglePreactProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<PixelToggleHandle | null>(null);
  const callbackRef = useRef(onCheckedChange);
  callbackRef.current = onCheckedChange;

  const initialRef = useRef({ checked, sound, reducedMotion, height, ariaLabel });
  initialRef.current = { checked, sound, reducedMotion, height, ariaLabel };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const handle = mountPixelToggle(host, {
      ...initialRef.current,
      onCheckedChange: (value) => callbackRef.current?.(value),
    });
    handleRef.current = handle;
    return () => {
      handleRef.current = null;
      handle.destroy();
    };
  }, []);

  useEffect(() => {
    handleRef.current?.update({
      checked,
      sound,
      reducedMotion,
      height,
      ariaLabel,
      onCheckedChange: (value) => callbackRef.current?.(value),
    });
  }, [checked, sound, reducedMotion, height, ariaLabel]);

  return <div ref={hostRef} class={className} style={style} data-pixel-toggle-host="" />;
}

export default PixelTogglePreact;