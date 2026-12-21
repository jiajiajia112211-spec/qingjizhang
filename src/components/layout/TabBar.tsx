import { lazy, Suspense } from 'react';
import { useLocation } from 'react-router-dom';
import { ChartPie, HandCoins, House, Plus, ReceiptText } from 'lucide-react';
import { useUIStore } from '../../store/useUIStore';
import { GlassTabs } from '../ui/GlassTabs';

// WebGL 液态玻璃引擎体积较大，拆成独立 chunk：先显示轻量蓝圆按钮，加载完成后无缝替换。
// 启动加载界面展示期间 App 会预取该 chunk，用户看到界面时通常已是 GlassButton。
const GlassButton = lazy(() =>
  import('@/components/liquid-glass').then((m) => ({ default: m.GlassButton })),
);

const TABS = [
  { to: '/', icon: House, label: '首页' },
  { to: '/transactions', icon: ReceiptText, label: '明细' },
  { to: '/reimburse', icon: HandCoins, label: '报销' },
  { to: '/stats', icon: ChartPie, label: '统计' },
] as const;

function haptic() {
  try {
    if ('vibrate' in navigator) navigator.vibrate(8);
  } catch {
    /* 忽略 */
  }
}

/**
 * 底部悬浮液态玻璃导航栏：四段 GlassTabs + 居中「记一笔」按钮。
 * 仅在四个 Tab 页面渲染（由 App 控制）。
 */
export function TabBar() {
  const openAdd = useUIStore((s) => s.openAdd);
  const { pathname } = useLocation();

  const handleAdd = () => {
    haptic();
    openAdd();
  };

  return (
    <nav
      aria-label="主导航"
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 px-3 pb-[calc(8px+var(--safe-bottom))]"
    >
      <div className="relative select-none">
        {/* 中央「记一笔」悬浮按钮：上游 GlassButton（tinted 蓝玻璃，按压膨胀/回弹） */}
        <Suspense
          fallback={
            <button
              type="button"
              aria-label="记一笔"
              onClick={handleAdd}
              className="absolute -top-[14px] left-1/2 z-30 flex h-[54px] w-[54px] -translate-x-1/2 items-center justify-center rounded-full bg-[#0066FF] text-white shadow-float"
            >
              <Plus className="h-[25px] w-[25px]" strokeWidth={2.5} />
            </button>
          }
        >
          <GlassButton
            aria-label="记一笔"
            material="tinted"
            size="lg"
            className="absolute -top-[14px] left-1/2 z-30 !h-[54px] !w-[54px] -translate-x-1/2 !px-0 rounded-full bg-[#0066FF] text-white shadow-float"
            onClick={handleAdd}
          >
            <Plus className="!h-[25px] !w-[25px]" strokeWidth={2.5} />
          </GlassButton>
        </Suspense>

        <GlassTabs items={TABS} value={pathname} centerGap ariaLabel="页面切换" />
      </div>
    </nav>
  );
}