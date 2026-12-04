import { useCallback, useRef } from 'react';

/**
 * 长按手势（用于进入多选模式）。
 * 移动超过 10px 视为滑动/滚动，自动取消长按。
 * 触发后可用 wasLongPress() 吞掉紧随其后的 click，避免「长按多选 + 松手误开编辑」。
 */
export function useLongPress(onLongPress: () => void, ms = 500) {
  const timer = useRef<number | null>(null);
  const fired = useRef(false);
  const cbRef = useRef(onLongPress);
  cbRef.current = onLongPress;

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      const sx = e.clientX;
      const sy = e.clientY;
      fired.current = false;

      const cancel = () => {
        if (timer.current !== null) {
          window.clearTimeout(timer.current);
          timer.current = null;
        }
        window.removeEventListener('pointermove', move);
      };
      const move = (ev: PointerEvent) => {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 10) cancel();
      };

      timer.current = window.setTimeout(() => {
        cancel();
        fired.current = true;
        cbRef.current();
      }, ms);
      window.addEventListener('pointermove', move, { passive: true });
      // 松手后等 click 派发完再清除标记：既能吞掉长按尾随的 click，
      // 又不会让多选模式下的下一次点选被误吞。
      window.addEventListener(
        'pointerup',
        () => {
          cancel();
          window.setTimeout(() => {
            fired.current = false;
          }, 0);
        },
        { once: true },
      );
      window.addEventListener(
        'pointercancel',
        () => {
          cancel();
          fired.current = false;
        },
        { once: true },
      );
    },
    [ms],
  );

  const wasLongPress = useCallback(() => {
    if (!fired.current) return false;
    fired.current = false;
    return true;
  }, []);

  return { onPointerDown, wasLongPress };
}
