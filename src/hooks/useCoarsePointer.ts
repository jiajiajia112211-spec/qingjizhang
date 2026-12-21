import { useEffect, useState } from 'react';

const COARSE_QUERY = '(hover: none), (pointer: coarse)';

function queryCoarse() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(COARSE_QUERY).matches
  );
}

/**
 * 触屏 / 手机（主指针为 coarse、无 hover）返回 true。
 * 用于启用纯 CSS 合成器底部导航：手机端不加载 WebGL 液态玻璃引擎，
 * 桌面端仍保留上游 GlassLens / GlassButton 的液态透镜效果。
 */
export function useCoarsePointer() {
  const [coarse, setCoarse] = useState(queryCoarse);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia(COARSE_QUERY);
    const sync = () => setCoarse(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  return coarse;
}