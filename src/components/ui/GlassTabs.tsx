import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';
import type { LucideIcon } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

export interface GlassTabItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

interface GlassTabsProps {
  items: readonly GlassTabItem[];
  /** 当前路由路径，用于同步选中态 */
  value: string;
  /** 中间留出一列给悬浮「+」按钮（四个 Tab 分列两侧） */
  centerGap?: boolean;
  ariaLabel?: string;
  className?: string;
}

const LENS_TOP = 7;
const SPRING_STIFFNESS = 420;
const SPRING_DAMPING = 34;
const DRAG_THRESHOLD = 5;

function haptic() {
  try {
    if ('vibrate' in navigator) navigator.vibrate(8);
  } catch {
    /* 忽略 */
  }
}

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function TabFace({ item, active }: { item: GlassTabItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center gap-[2px] ${
        active ? 'text-ios-blue dark:text-[#4DA3FF]' : 'text-ios-secondary dark:text-[#98989F]'
      }`}
    >
      <span
        className={`flex h-[27px] w-[46px] items-center justify-center rounded-full ${
          active ? 'bg-ios-blue/[0.11] dark:bg-ios-blue/[0.18]' : ''
        }`}
      >
        <Icon className="h-[21px] w-[21px]" strokeWidth={active ? 2.3 : 1.9} />
      </span>
      <span className={`text-[10px] leading-[12px] ${active ? 'font-semibold' : 'font-medium'}`}>
        {item.label}
      </span>
    </div>
  );
}

/**
 * Liquid Glass 分段切换：
 * - 选中态是一枚液态玻璃透镜，点击时弹簧滑动到目标项；
 * - 支持按住横向拖拽，透镜跟手并把经过的图标/文字放大、轻微横向弯折；
 * - 底层文字在透镜区域被镂空，透镜内是同一套内容的折射副本，避免重影；
 * - 交互仍由真实 <Link> 承载，支持键盘 Tab / Enter 与当前页 aria-current。
 */
export function GlassTabs({
  items,
  value,
  centerGap = false,
  ariaLabel = '页面切换',
  className = '',
}: GlassTabsProps) {
  const navigate = useNavigate();
  const trackRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  const activeIndex = Math.max(
    0,
    items.findIndex((it) => it.to === value),
  );
  const activeRef = useRef(activeIndex);
  const previewRef = useRef<number | null>(null);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const visualActive = previewIndex ?? activeIndex;

  const slotCount = centerGap ? items.length + 1 : items.length;
  const half = Math.ceil(items.length / 2);
  const slotOf = (i: number) => (centerGap && i >= half ? i + 1 : i);

  const geomRef = useRef({
    trackW: 0,
    trackH: 62,
    lensW: 0,
    centers: [] as number[],
  });

  const animRef = useRef({
    x: 0,
    v: 0,
    target: 0,
    dragging: false,
    pointerX: 0,
    raf: 0,
    last: 0,
  });

  const pointerRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  const suppressClickUntilRef = useRef(0);

  const setPreview = useCallback((idx: number | null) => {
    if (previewRef.current === idx) return;
    previewRef.current = idx;
    setPreviewIndex(idx);
  }, []);

  const nearestIndex = useCallback((x: number) => {
    const centers = geomRef.current.centers;
    if (!centers.length) return 0;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < centers.length; i += 1) {
      const d = Math.abs(centers[i] - x);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  }, []);

  const applyLens = useCallback((x: number) => {
    const track = trackRef.current;
    const lens = lensRef.current;
    const inner = innerRef.current;
    const { lensW, trackH } = geomRef.current;
    if (!track || !lens || !inner || !lensW) return;

    const left = x - lensW / 2;
    track.style.setProperty('--lens-c', `${x.toFixed(2)}px`);
    track.style.setProperty('--lens-l', `${left.toFixed(2)}px`);
    lens.style.transform = `translate3d(${left.toFixed(2)}px, 0, 0)`;

    // 滑动越快，透镜内文字横向拉伸越明显（类似镜片挤压/弯折）
    const speed = Math.abs(animRef.current.v);
    const stretch = Math.min(speed * 0.00016, 0.09);
    const sx = 1.15 + stretch;
    const sy = 1.075 - stretch * 0.28;
    inner.style.transformOrigin = `${x.toFixed(2)}px ${(trackH / 2).toFixed(2)}px`;
    inner.style.transform =
      `translate3d(${(-left).toFixed(2)}px, ${-LENS_TOP}px, 0) ` +
      `scale(${sx.toFixed(3)}, ${sy.toFixed(4)})`;
  }, []);

  const stopLoop = useCallback(() => {
    if (animRef.current.raf) {
      cancelAnimationFrame(animRef.current.raf);
      animRef.current.raf = 0;
    }
  }, []);

  const startLoop = useCallback(() => {
    if (animRef.current.raf) return;
    animRef.current.last = performance.now();
    const tick = (now: number) => {
      const a = animRef.current;
      const dt = Math.min(Math.max((now - a.last) / 1000, 0.001), 0.034);
      a.last = now;
      let moving = true;

      if (a.dragging) {
        const prev = a.x;
        const alpha = 1 - Math.exp(-26 * dt);
        a.x += (a.pointerX - a.x) * alpha;
        a.v = dt > 0 ? (a.x - prev) / dt : 0;
      } else {
        const acc = (a.target - a.x) * SPRING_STIFFNESS - a.v * SPRING_DAMPING;
        a.v += acc * dt;
        a.x += a.v * dt;
        if (Math.abs(a.target - a.x) < 0.05 && Math.abs(a.v) < 1.5) {
          a.x = a.target;
          a.v = 0;
          moving = false;
        }
      }

      applyLens(a.x);
      if (moving) {
        a.raf = requestAnimationFrame(tick);
      } else {
        a.raf = 0;
      }
    };
    animRef.current.raf = requestAnimationFrame(tick);
  }, [applyLens]);

  const snapTo = useCallback(
    (index: number, immediate = false) => {
      const centers = geomRef.current.centers;
      if (!centers.length) return;
      const target = centers[Math.min(Math.max(index, 0), centers.length - 1)];
      const a = animRef.current;
      a.target = target;
      if (immediate || prefersReducedMotion()) {
        stopLoop();
        a.x = target;
        a.v = 0;
        applyLens(a.x);
      } else {
        startLoop();
      }
    },
    [applyLens, startLoop, stopLoop],
  );

  const measure = useCallback(() => {
    const track = trackRef.current;
    const lens = lensRef.current;
    if (!track || !lens) return;
    const w = track.clientWidth;
    const h = track.clientHeight;
    if (!w || !h) return;

    const colW = w / slotCount;
    const lensW = Math.max(46, Math.min(92, colW - 10));
    const centers = items.map((_, i) => colW * (slotOf(i) + 0.5));
    geomRef.current = { trackW: w, trackH: h, lensW, centers };

    track.style.setProperty('--track-w', `${w}px`);
    track.style.setProperty('--track-h', `${h}px`);
    track.style.setProperty('--lens-w', `${lensW}px`);
    lens.style.width = `${lensW}px`;
    lens.style.opacity = '1';
    track.dataset.ready = 'true';

    const a = animRef.current;
    const target = centers[Math.min(activeRef.current, centers.length - 1)] ?? 0;
    a.x = target;
    a.v = 0;
    a.target = target;
    a.dragging = false;
    applyLens(a.x);
  }, [applyLens, items, slotCount]);

  // 首帧测量并定位；容器尺寸变化（旋转屏幕/桌面缩放）时重新对齐
  useLayoutEffect(() => {
    measure();
    const track = trackRef.current;
    if (!track) return undefined;
    const ro = new ResizeObserver(() => {
      if (!pointerRef.current) measure();
    });
    ro.observe(track);
    return () => {
      ro.disconnect();
      stopLoop();
    };
  }, [measure, stopLoop]);

  // 路由变化（点击、键盘、浏览器返回）时透镜滑到新选中项
  useEffect(() => {
    activeRef.current = activeIndex;
    if (previewRef.current !== null) {
      previewRef.current = null;
      setPreviewIndex(null);
    }
    if (!pointerRef.current) snapTo(activeIndex);
  }, [activeIndex, snapTo]);

  const releasePointer = useCallback(() => {
    pointerRef.current = null;
    animRef.current.dragging = false;
    const track = trackRef.current;
    if (track) delete track.dataset.dragging;
  }, []);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (pointerRef.current) return;
    if (!geomRef.current.centers.length) return;
    pointerRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* 某些浏览器不支持 capture 时仍可在轨道内拖动 */
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = pointerRef.current;
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.startX;
    const dy = e.clientY - p.startY;

    if (!p.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      p.moved = true;
      const a = animRef.current;
      a.dragging = true;
      a.pointerX = a.x;
      a.v = 0;
      trackRef.current?.setAttribute('data-dragging', 'true');
      startLoop();
    }

    const track = trackRef.current;
    const centers = geomRef.current.centers;
    if (!track || !centers.length) return;
    const rect = track.getBoundingClientRect();
    const rawX = e.clientX - rect.left;
    const x = Math.min(centers[centers.length - 1], Math.max(centers[0], rawX));
    animRef.current.pointerX = x;

    const idx = nearestIndex(x);
    if (idx !== previewRef.current) setPreview(idx);
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = pointerRef.current;
    if (!p || p.id !== e.pointerId) return;
    const track = trackRef.current;
    const centers = geomRef.current.centers;
    if (!track || !centers.length) {
      releasePointer();
      return;
    }
    const rect = track.getBoundingClientRect();
    const rawX = e.clientX - rect.left;
    const x = Math.min(centers[centers.length - 1], Math.max(centers[0], rawX));
    const idx = nearestIndex(x);

    releasePointer();
    // 屏蔽本次指针操作后浏览器补发的 click，导航统一在 pointerup 处理
    suppressClickUntilRef.current = performance.now() + 500;
    if (idx !== activeRef.current) {
      setPreview(idx);
    } else if (previewRef.current !== null) {
      setPreview(null);
    }
    snapTo(idx);
    navigate(items[idx].to);
    haptic();
  };

  const handlePointerCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = pointerRef.current;
    if (!p || p.id !== e.pointerId) return;
    releasePointer();
    setPreview(null);
    snapTo(activeRef.current);
  };

  const handleLostPointerCapture = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = pointerRef.current;
    if (!p || p.id !== e.pointerId) return;
    releasePointer();
    setPreview(null);
    snapTo(activeRef.current);
  };

  const handleClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    // 键盘触发的 click detail 为 0，不拦截；指针触发的 click 由 pointerup 导航
    if (e.detail !== 0 && performance.now() < suppressClickUntilRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const gridStyle = { gridTemplateColumns: `repeat(${slotCount}, minmax(0, 1fr))` };

  return (
    <div
      ref={trackRef}
      role="group"
      aria-label={ariaLabel}
      className={`glass-tabs-track no-select ${className}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handleLostPointerCapture}
      onClickCapture={handleClickCapture}
    >
      {/* 底层图标/文字：透镜所在区域被镂空 */}
      <div className="glass-tabs-visual" aria-hidden="true" style={gridStyle}>
        {items.map((item, i) => (
          <div
            key={item.to}
            className="glass-tab-face"
            style={{ gridColumn: slotOf(i) + 1 }}
          >
            <TabFace item={item} active={i === visualActive} />
          </div>
        ))}
      </div>

      {/* 液态玻璃透镜：内部是整体放大的折射副本，随位置弯折经过的标签 */}
      <div ref={lensRef} className="glass-tabs-lens" aria-hidden="true">
        <div ref={innerRef} className="glass-tabs-lens-inner" style={gridStyle}>
          {items.map((item, i) => (
            <div
              key={item.to}
              className="glass-tab-face"
              style={{ gridColumn: slotOf(i) + 1 }}
            >
              <TabFace item={item} active={i === visualActive} />
            </div>
          ))}
        </div>
      </div>

      {/* 可访问的真实链接层：点击、键盘 Enter、右键新标签页都可用 */}
      <div className="glass-tabs-links" style={gridStyle}>
        {items.map((item, i) => (
          <Link
            key={item.to}
            to={item.to}
            draggable={false}
            aria-label={item.label}
            aria-current={i === activeIndex ? 'page' : undefined}
            style={{ gridColumn: slotOf(i) + 1 }}
            onClick={() => haptic()}
          >
            <span className="sr-only">{item.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}