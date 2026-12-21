import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import { mountPixelToggle } from './motion-runtime';
import type { PixelToggleHandle } from './motion-runtime';

export interface PixelToggleProps {
  /** Day state: true = day, false = night. Default false. */
  checked?: boolean;
  /** Called only when the user changes the state (tap, drag, keyboard, AT click). */
  onCheckedChange?: (checked: boolean) => void;
  /** Soft triangle-wave click. Default true; never autoplays. */
  sound?: boolean;
  /** Override the system reduced-motion preference. */
  reducedMotion?: boolean;
  /** Logical scene height (width fixed at 720, scales proportionally). Default 540. */
  height?: number;
  /** Accessible label for the native role="switch" button. */
  ariaLabel?: string;
  /** Class for the outer host wrapper (width is full by default). */
  className?: string;
  /** Style for the outer host wrapper (e.g. CSS variables like --pt-radius). */
  style?: CSSProperties;
}

/**
 * 像素日夜开关 (PixelToggle) — React entry.
 * All layout, graphics and algorithms live in the framework-agnostic engine/runtime files.
 */
export function PixelToggle({
  checked = false,
  onCheckedChange,
  sound = true,
  reducedMotion,
  height = 540,
  ariaLabel = '切换日间/夜间模式',
  className,
  style,
}: PixelToggleProps) {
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
      onCheckedChange: (next) => {
        callbackRef.current?.(next);
      },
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
      onCheckedChange: (next) => {
        callbackRef.current?.(next);
      },
    });
  }, [checked, sound, reducedMotion, height, ariaLabel]);

  return <div ref={hostRef} className={className} style={style} data-pixel-toggle-host="" />;
}

PixelToggle.displayName = 'PixelToggle';

export default PixelToggle;