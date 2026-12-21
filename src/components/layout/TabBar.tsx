import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { HandCoins, House, Plus, ReceiptText, Settings } from 'lucide-react';
import { useUIStore } from '../../store/useUIStore';
import { useCoarsePointer } from '../../hooks/useCoarsePointer';

// WebGL 液态玻璃引擎体积较大，拆成独立 chunk：先显示轻量蓝圆按钮，加载完成后无缝替换。
// 玻璃透镜同样异步加载，启动界面期间由 App 预取；仅在桌面（精细指针）设备挂载。
const GlassButton = lazy(() =>
  import('@/components/liquid-glass/glass-button').then((m) => ({ default: m.GlassButton })),
);
const GlassLens = lazy(() =>
  import('@/components/liquid-glass/glass-lens').then((m) => ({ default: m.GlassLens })),
);

/** 底部四个导航项：首页 / 明细 / 报销 / 设置（统计改由首页顶部入口进入） */
const TABS = [
  { to: '/', icon: House, label: '首页' },
  { to: '/transactions', icon: ReceiptText, label: '明细' },
  { to: '/reimburse', icon: HandCoins, label: '报销' },
  { to: '/settings', icon: Settings, label: '设置' },
] as const;

/** 前两项在中央「+」左侧，后两项在右侧 */
const LEFT_TABS = TABS.slice(0, 2);
const RIGHT_TABS = TABS.slice(2);

const PLUS_CLASS =
  'absolute -top-[12px] left-1/2 z-30 flex h-[54px] w-[54px] -translate-x-1/2 items-center justify-center rounded-full text-white shadow-float outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2';

function haptic() {
  try {
    if ('vibrate' in navigator) navigator.vibrate(8);
  } catch {
    /* 忽略 */
  }
}

/**
 * 底部悬浮导航栏：
 * - 桌面（精细指针）：上游 bilalgursen/liquid-glass 的 GlassTabs 视觉 + GlassLens 液态透镜
 *   （玻璃选中块在选项间滑行、经过时鼓起折射、按住/拖动可唤起玻璃）；
 * - 触屏 / 手机：轻量模式下不挂载 GlassLens / GlassButton（零 WebGL、零 backdrop-filter），
 *   选中块改为合成器线程 transform 滑动的白色药丸，中央「+」为纯 CSS 蓝玻璃圆按钮，
 *   保留完全一致的布局、点击、键盘方向键与 aria-selected；
 * - 选项始终是真实 <Link role="tab">，仅在四个 Tab 页面渲染（由 App 控制）。
 */
export function TabBar() {
  const openAdd = useUIStore((s) => s.openAdd);
  const { pathname } = useLocation();
  const coarse = useCoarsePointer();
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const trackRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  const activePath = TABS.some((t) => t.to === pathname) ? pathname : '/';
  const activeIndex = Math.max(
    0,
    TABS.findIndex((t) => t.to === activePath),
  );

  // 轻量模式：测量当前选中 Tab 在轨道内的位置，作为滑动药丸的 transform 目标
  useLayoutEffect(() => {
    if (!coarse) return undefined;
    const track = trackRef.current;
    const activeEl = linkRefs.current[activeIndex];
    if (!track || !activeEl) return undefined;
    let raf = 0;
    const measure = () => {
      const tr = track.getBoundingClientRect();
      const r = activeEl.getBoundingClientRect();
      if (!r.width || !tr.width) return;
      const next = { x: r.left - tr.left, y: r.top - tr.top, w: r.width, h: r.height };
      setPill((prev) =>
        prev &&
        Math.abs(prev.x - next.x) < 0.25 &&
        Math.abs(prev.y - next.y) < 0.25 &&
        Math.abs(prev.w - next.w) < 0.25 &&
        Math.abs(prev.h - next.h) < 0.25
          ? prev
          : next,
      );
    };
    measure();
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    });
    ro.observe(track);
    window.addEventListener('orientationchange', measure);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('orientationchange', measure);
    };
  }, [coarse, activeIndex]);

  const handleAdd = () => {
    haptic();
    openAdd();
  };

  const handleTabKeyDown = (e: ReactKeyboardEvent<HTMLAnchorElement>, index: number) => {
    let next = index;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (index + 1) % TABS.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    else return;
    e.preventDefault();
    const el = linkRefs.current[next];
    if (!el) return;
    el.focus();
    el.click();
  };

  const renderTab = (item: (typeof TABS)[number], index: number) => {
    const Icon = item.icon;
    const active = item.to === activePath;
    return (
      <Link
        key={item.to}
        ref={(el) => {
          linkRefs.current[index] = el;
        }}
        to={item.to}
        role="tab"
        draggable={false}
        aria-selected={active}
        tabIndex={active ? 0 : -1}
        className="nav-glass-tab relative z-10 inline-flex h-11 min-w-0 cursor-pointer items-center justify-center gap-1 rounded-full px-1 text-[13px] font-semibold outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF]"
        onClick={() => haptic()}
        onKeyDown={(e) => handleTabKeyDown(e, index)}
      >
        {!coarse && active && (
          <span
            aria-hidden="true"
            data-glass-highlight=""
            className="nav-glass-highlight absolute inset-0 rounded-full"
          />
        )}
        <Icon
          aria-hidden="true"
          className="relative z-20 h-[17px] w-[17px] shrink-0"
          strokeWidth={active ? 2.25 : 1.9}
        />
        <span className="relative z-20 truncate">{item.label}</span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="主导航"
      data-glass-skip=""
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 px-3 pb-[calc(8px+var(--safe-bottom))]"
    >
      <div className="relative select-none">
        {/* 中央「记一笔」悬浮按钮：手机端纯 CSS 蓝玻璃，桌面端上游 GlassButton（按压膨胀/回弹） */}
        {coarse ? (
          <button
            type="button"
            aria-label="记一笔"
            onClick={handleAdd}
            className={`tab-plus-css ${PLUS_CLASS} transition-transform duration-150 active:scale-95`}
          >
            <Plus className="h-[25px] w-[25px]" strokeWidth={2.5} />
          </button>
        ) : (
          <Suspense
            fallback={
              <button
                type="button"
                aria-label="记一笔"
                onClick={handleAdd}
                className={`tab-plus-css ${PLUS_CLASS}`}
              >
                <Plus className="h-[25px] w-[25px]" strokeWidth={2.5} />
              </button>
            }
          >
            <GlassButton
              aria-label="记一笔"
              material="tinted"
              size="lg"
              className="absolute -top-[12px] left-1/2 z-30 !h-[54px] !w-[54px] -translate-x-1/2 !px-0 rounded-full bg-[#0066FF] text-white shadow-float"
              onClick={handleAdd}
            >
              <Plus className="!h-[25px] !w-[25px]" strokeWidth={2.5} />
            </GlassButton>
          </Suspense>
        )}

        {/* 上游 GlassTabs 同款轨道：浅灰透明胶囊 + 白色选中块；桌面端由 GlassLens 接管，手机端为 CSS 滑块 */}
        <div
          ref={trackRef}
          role="tablist"
          aria-label="页面切换"
          data-glass-host={coarse ? undefined : ''}
          className="nav-glass-track relative isolate grid items-center gap-1 rounded-full p-1"
          style={{
            gridTemplateColumns:
              'minmax(0, 1fr) minmax(0, 1fr) clamp(48px, 15.5vw, 62px) minmax(0, 1fr) minmax(0, 1fr)',
          }}
        >
          {coarse ? (
            pill && (
              <span
                aria-hidden="true"
                data-nav-pill=""
                className="nav-speed-pill"
                style={{
                  width: pill.w,
                  height: pill.h,
                  transform: `translate3d(${pill.x}px, ${pill.y}px, 0)`,
                }}
              />
            )
          ) : (
            <Suspense fallback={null}>
              <GlassLens value={activePath} orientation="horizontal" />
            </Suspense>
          )}
          {LEFT_TABS.map((item, i) => renderTab(item, i))}
          <span aria-hidden="true" className="pointer-events-none h-11" />
          {RIGHT_TABS.map((item, i) => renderTab(item, i + LEFT_TABS.length))}
        </div>
      </div>
    </nav>
  );
}