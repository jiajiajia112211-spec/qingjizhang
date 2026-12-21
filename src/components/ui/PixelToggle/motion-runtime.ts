/**
 * motion-runtime.ts
 * DOM lifecycle, input wiring, audio and animation-frame management for PixelToggle.
 * Shares the framework-agnostic PixelToggleEngine across React / Vue / Svelte / Solid /
 * Preact / Vanilla entry points. No DOM access at module evaluation time.
 */
import { PixelToggleEngine } from './PixelToggleEngine';
import type { PixelToggleEngineHooks } from './PixelToggleEngine';

export interface PixelToggleOptions {
  /** true = day, false = night. Default false. */
  checked?: boolean;
  /** Called only for user-caused changes (click, drag, keyboard, assistive click). */
  onCheckedChange?: (checked: boolean) => void;
  /** Enable the soft triangle-wave click (no autoplay). Default true. */
  sound?: boolean;
  /** Override the system reduced-motion preference. */
  reducedMotion?: boolean;
  /** Logical scene height; scene width stays 720 and scales proportionally. Default 540. */
  height?: number;
  /** Accessible name for the native switch button. */
  ariaLabel?: string;
  /** Optional class appended to the scene root. */
  className?: string;
}

export interface PixelToggleUpdate {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  sound?: boolean;
  reducedMotion?: boolean | undefined;
  height?: number;
  ariaLabel?: string;
}

export interface PixelToggleHandle {
  readonly element: HTMLElement;
  readonly button: HTMLButtonElement;
  isChecked(): boolean;
  setChecked(checked: boolean, options?: { animate?: boolean }): void;
  update(next: PixelToggleUpdate): void;
  /** Re-measure the host element and repaint (useful after layout changes). */
  refresh(): void;
  destroy(): void;
}

const STYLE_ID = 'pixel-toggle-runtime-styles-v1';
let styleRefCount = 0;

const CSS_TEXT = `
.pt-root{position:relative;width:100%;max-width:720px;margin:0 auto;overflow:hidden;border-radius:var(--pt-radius,24px);background:#f4f4f4;aspect-ratio:720 / 540;isolation:isolate;contain:layout paint;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;}
.pt-root[data-mode="fallback"][data-day="false"]{background:radial-gradient(140% 155% at 92% -8%,#212123 0%,#0d0d0e 100%);}
.pt-root[data-mode="fallback"][data-day="true"]{background:radial-gradient(140% 155% at 92% -8%,#ececea 0%,#cdcdcc 100%);}
.pt-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;}
.pt-canvas-gl{z-index:0;}
.pt-canvas-2d{z-index:0;display:none;}
.pt-root[data-mode="fallback"] .pt-canvas-gl{display:none;}
.pt-root[data-mode="fallback"] .pt-canvas-2d{display:block;}
.pt-switch{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:59.944444%;aspect-ratio:520 / 272;padding:0;margin:0;border:0;border-radius:16.538462% / 31.617647%;background:transparent;color:transparent;font-size:0;line-height:0;z-index:2;cursor:grab;touch-action:pan-y;outline:none;-webkit-appearance:none;appearance:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;}
.pt-switch:focus-visible{outline:3px solid #3b82f6;outline-offset:4px;}
.pt-root[data-pressed="true"] .pt-switch{cursor:grabbing;}
@media (prefers-contrast: more){.pt-switch:focus-visible{outline-width:4px;}}
`;

function acquireStyles(): () => void {
  if (typeof document === 'undefined') return () => {};
  let el = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement('style');
    el.id = STYLE_ID;
    el.textContent = CSS_TEXT;
    document.head.appendChild(el);
  }
  styleRefCount += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    styleRefCount = Math.max(0, styleRefCount - 1);
    if (styleRefCount === 0) {
      const existing = document.getElementById(STYLE_ID);
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    }
  };
}

function sanitizeHeight(h: number | undefined): number {
  const n = Number(h);
  if (!Number.isFinite(n) || n < 240 || n > 1600) return 540;
  return Math.round(n);
}

export function mountPixelToggle(
  container: HTMLElement,
  options: PixelToggleOptions = {},
): PixelToggleHandle {
  if (typeof document === 'undefined') {
    throw new Error('PixelToggle can only be mounted in a browser environment.');
  }
  if (!container) throw new Error('PixelToggle requires a container element.');

  const doc = container.ownerDocument;
  const win = doc.defaultView ?? window;
  const releaseStyles = acquireStyles();

  const state: {
    checked: boolean;
    sound: boolean;
    reducedMotion: boolean | undefined;
    height: number;
    ariaLabel: string;
    onCheckedChange?: (checked: boolean) => void;
  } = {
    checked: !!options.checked,
    sound: options.sound !== false,
    reducedMotion: options.reducedMotion,
    height: sanitizeHeight(options.height),
    ariaLabel: options.ariaLabel || '切换日间/夜间模式',
    onCheckedChange: options.onCheckedChange,
  };

  // --- DOM -----------------------------------------------------------------
  const root = doc.createElement('div');
  root.className = options.className ? `pt-root ${options.className}` : 'pt-root';
  root.dataset.mode = 'webgl';
  root.dataset.day = state.checked ? 'true' : 'false';
  root.dataset.pressed = 'false';
  root.style.aspectRatio = `720 / ${state.height}`;

  const glCanvas = doc.createElement('canvas');
  glCanvas.className = 'pt-canvas pt-canvas-gl';
  glCanvas.setAttribute('aria-hidden', 'true');

  const canvas2d = doc.createElement('canvas');
  canvas2d.className = 'pt-canvas pt-canvas-2d';
  canvas2d.setAttribute('aria-hidden', 'true');

  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'pt-switch';
  button.setAttribute('role', 'switch');
  button.setAttribute('aria-checked', state.checked ? 'true' : 'false');
  button.setAttribute('aria-label', state.ariaLabel);

  root.appendChild(glCanvas);
  root.appendChild(canvas2d);
  root.appendChild(button);
  container.appendChild(root);

  // --- Lifecycle / RAF -----------------------------------------------------
  let destroyed = false;
  let rafId = 0;
  let activePointerId: number | null = null;
  let suppressClickUntil = 0;
  let lastKeyToggle = -1e9;
  let resizeObserver: ResizeObserver | null = null;
  let audioCtx: AudioContext | null = null;

  const ensureFrame = () => {
    if (destroyed || doc.hidden) return;
    if (rafId) return;
    rafId = win.requestAnimationFrame(onFrame);
  };

  const onFrame = (ts: number) => {
    rafId = 0;
    if (destroyed) return;
    if (doc.hidden) {
      engine.settleAll();
      engine.render();
      return;
    }
    engine.step(ts);
    engine.render();
    if (engine.needsAnimation(ts)) ensureFrame();
  };

  // --- Audio ---------------------------------------------------------------
  const playSound = (day: boolean) => {
    if (!state.sound) return;
    try {
      const AC =
        win.AudioContext ||
        (win as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      const ctx = audioCtx;
      if (ctx.state === 'suspended') {
        const resumed = ctx.resume();
        if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {});
      }
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(day ? 1500 : 900, t0);
      osc.frequency.exponentialRampToValueAtTime(day ? 2300 : 480, t0 + 0.1);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.11, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.112);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          /* already disconnected */
        }
      };
    } catch {
      /* audio is best-effort and must never break the switch */
    }
  };

  // --- Engine hooks --------------------------------------------------------
  const hooks: PixelToggleEngineHooks = {
    requestFrame: ensureFrame,
    onCheckedChange: (checked) => {
      button.setAttribute('aria-checked', checked ? 'true' : 'false');
      root.dataset.day = checked ? 'true' : 'false';
      state.checked = checked;
    },
    onUserCheckedChange: (checked, meta) => {
      if (meta.sound) playSound(checked);
      try {
        state.onCheckedChange?.(checked);
      } catch (err) {
        // Surface user callback errors without corrupting runtime state.
        win.setTimeout(() => {
          throw err;
        }, 0);
      }
    },
    onPressedChange: (pressed) => {
      root.dataset.pressed = pressed ? 'true' : 'false';
    },
    onModeChange: (mode) => {
      root.dataset.renderer = mode;
    },
  };

  // --- Reduced motion ------------------------------------------------------
  const mqRM =
    typeof win.matchMedia === 'function'
      ? win.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
  const getEffectiveReducedMotion = () =>
    state.reducedMotion !== undefined ? !!state.reducedMotion : !!(mqRM && mqRM.matches);

  // --- Engine --------------------------------------------------------------
  const engine = new PixelToggleEngine(root, button, glCanvas, canvas2d, hooks, {
    checked: state.checked,
    reducedMotion: getEffectiveReducedMotion(),
    height: state.height,
  });
  root.dataset.renderer = root.dataset.mode === 'fallback' ? 'fallback' : 'webgl';

  // --- Measuring / resizing ------------------------------------------------
  const refresh = () => {
    if (destroyed) return;
    const rect = root.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    // Cap backing-store DPR at 2: on 3x phones this cuts fragment shading work ~2.25x with no visible loss for crisp pixel art.
    engine.resize(rect.width, rect.height, Math.min(win.devicePixelRatio || 1, 2));
  };

  // --- Pointer input -------------------------------------------------------
  const onPointerDown = (e: PointerEvent) => {
    if (destroyed) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (activePointerId !== null) return;
    activePointerId = e.pointerId;
    try {
      button.setPointerCapture(e.pointerId);
    } catch {
      /* capture is optional */
    }
    suppressClickUntil = 0;
    engine.handlePointerDown(e.clientX, e.clientY, performance.now());
    ensureFrame();
  };

  const onPointerMove = (e: PointerEvent) => {
    if (destroyed || activePointerId === null || e.pointerId !== activePointerId) return;
    engine.handlePointerMove(e.clientX, e.clientY, performance.now());
    ensureFrame();
  };

  const finishPointer = (e: PointerEvent, cancelled: boolean) => {
    if (activePointerId === null || e.pointerId !== activePointerId) return;
    const id = activePointerId;
    activePointerId = null;
    try {
      if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
    } catch {
      /* ignore */
    }
    const now = performance.now();
    if (cancelled) engine.handlePointerCancel(now);
    else engine.handlePointerUp(e.clientX, e.clientY, now);
    // Swallow the synthetic click that follows pointerup / pointercancel.
    suppressClickUntil = now + 650;
    ensureFrame();
  };

  const onPointerUp = (e: PointerEvent) => finishPointer(e, false);
  const onPointerCancel = (e: PointerEvent) => finishPointer(e, true);
  const onLostPointerCapture = (e: PointerEvent) => {
    if (activePointerId !== null && e.pointerId === activePointerId) finishPointer(e, true);
  };

  const onHoverMove = (e: PointerEvent) => {
    if (destroyed || activePointerId !== null) return;
    if (e.pointerType === 'touch') return;
    engine.handleHoverMove(e.clientX, e.clientY, performance.now());
  };

  const onClick = (e: MouseEvent) => {
    if (destroyed) return;
    const now = performance.now();
    if (now < suppressClickUntil || now - lastKeyToggle < 500) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    // Assistive-technology / programmatic click without a preceding pointerdown.
    engine.handleDirectClick(now);
    ensureFrame();
  };

  // --- Keyboard input ------------------------------------------------------
  const isActivationKey = (key: string) => key === ' ' || key === 'Spacebar' || key === 'Enter';

  const onKeyDown = (e: KeyboardEvent) => {
    if (destroyed) return;
    if (!isActivationKey(e.key)) return;
    e.preventDefault();
    if (e.repeat) return;
    lastKeyToggle = performance.now();
    engine.handleKeyDown(lastKeyToggle);
    ensureFrame();
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (destroyed) return;
    if (!isActivationKey(e.key)) return;
    e.preventDefault();
    engine.handleKeyUp();
    ensureFrame();
  };

  const onBlur = () => {
    if (destroyed) return;
    engine.handleKeyUp();
    ensureFrame();
  };

  // --- Visibility / resize / reduced-motion listeners ----------------------
  const onVisibilityChange = () => {
    if (destroyed) return;
    if (doc.hidden) {
      if (rafId) {
        win.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (activePointerId !== null) {
        try {
          if (button.hasPointerCapture(activePointerId)) {
            button.releasePointerCapture(activePointerId);
          }
        } catch {
          /* ignore */
        }
        activePointerId = null;
      }
      engine.settleAll();
      engine.render();
    } else {
      refresh();
      engine.render();
      ensureFrame();
    }
  };

  const onWindowResize = () => refresh();

  const onReducedMotionChange = () => {
    if (destroyed) return;
    engine.setReducedMotion(getEffectiveReducedMotion());
    ensureFrame();
  };

  // --- Attach listeners ----------------------------------------------------
  button.addEventListener('pointerdown', onPointerDown);
  button.addEventListener('pointermove', onPointerMove);
  button.addEventListener('pointerup', onPointerUp);
  button.addEventListener('pointercancel', onPointerCancel);
  button.addEventListener('lostpointercapture', onLostPointerCapture);
  button.addEventListener('click', onClick);
  button.addEventListener('keydown', onKeyDown);
  button.addEventListener('keyup', onKeyUp);
  button.addEventListener('blur', onBlur);
  root.addEventListener('pointermove', onHoverMove);
  doc.addEventListener('visibilitychange', onVisibilityChange);
  win.addEventListener('resize', onWindowResize);
  win.addEventListener('orientationchange', onWindowResize);

  if (mqRM) {
    if (typeof mqRM.addEventListener === 'function') {
      mqRM.addEventListener('change', onReducedMotionChange);
    } else if (typeof (mqRM as unknown as { addListener?: (cb: () => void) => void }).addListener === 'function') {
      (mqRM as unknown as { addListener: (cb: () => void) => void }).addListener(onReducedMotionChange);
    }
  }

  if (typeof win.ResizeObserver === 'function') {
    resizeObserver = new win.ResizeObserver(() => refresh());
    resizeObserver.observe(root);
  }

  // Initial paint.
  refresh();
  engine.render();

  // --- Public handle -------------------------------------------------------
  const handle: PixelToggleHandle = {
    element: root,
    button,
    isChecked: () => engine.isChecked(),
    setChecked: (checked, opts) => {
      if (destroyed) return;
      // While the page is hidden, land immediately instead of queuing an animation.
      engine.setChecked(!!checked, { animate: opts?.animate !== false && !doc.hidden });
      ensureFrame();
    },
    update: (next) => {
      if (destroyed) return;
      if ('onCheckedChange' in next) state.onCheckedChange = next.onCheckedChange;
      if ('sound' in next) state.sound = next.sound !== false;
      if ('ariaLabel' in next && next.ariaLabel) {
        state.ariaLabel = next.ariaLabel;
        button.setAttribute('aria-label', state.ariaLabel);
      }
      if ('reducedMotion' in next) {
        state.reducedMotion = next.reducedMotion;
        engine.setReducedMotion(getEffectiveReducedMotion());
      }
      if ('height' in next) {
        const h = sanitizeHeight(next.height);
        if (h !== state.height) {
          state.height = h;
          root.style.aspectRatio = `720 / ${h}`;
          engine.setSceneHeight(h);
          refresh();
        }
      }
      if ('checked' in next && next.checked !== undefined && !!next.checked !== engine.isChecked()) {
        engine.setChecked(!!next.checked, { animate: !doc.hidden });
        ensureFrame();
      }
    },
    refresh: () => {
      refresh();
      engine.render();
    },
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      if (rafId) {
        win.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      if (activePointerId !== null) {
        try {
          if (button.hasPointerCapture(activePointerId)) {
            button.releasePointerCapture(activePointerId);
          }
        } catch {
          /* ignore */
        }
        activePointerId = null;
      }
      button.removeEventListener('pointerdown', onPointerDown);
      button.removeEventListener('pointermove', onPointerMove);
      button.removeEventListener('pointerup', onPointerUp);
      button.removeEventListener('pointercancel', onPointerCancel);
      button.removeEventListener('lostpointercapture', onLostPointerCapture);
      button.removeEventListener('click', onClick);
      button.removeEventListener('keydown', onKeyDown);
      button.removeEventListener('keyup', onKeyUp);
      button.removeEventListener('blur', onBlur);
      root.removeEventListener('pointermove', onHoverMove);
      doc.removeEventListener('visibilitychange', onVisibilityChange);
      win.removeEventListener('resize', onWindowResize);
      win.removeEventListener('orientationchange', onWindowResize);
      if (mqRM) {
        if (typeof mqRM.removeEventListener === 'function') {
          mqRM.removeEventListener('change', onReducedMotionChange);
        } else if (typeof (mqRM as unknown as { removeListener?: (cb: () => void) => void }).removeListener === 'function') {
          (mqRM as unknown as { removeListener: (cb: () => void) => void }).removeListener(onReducedMotionChange);
        }
      }
      if (audioCtx) {
        try {
          const closing = audioCtx.close();
          if (closing && typeof closing.catch === 'function') closing.catch(() => {});
        } catch {
          /* ignore */
        }
        audioCtx = null;
      }
      engine.destroy();
      if (root.parentNode) root.parentNode.removeChild(root);
      releaseStyles();
    },
  };

  return handle;
}

export default mountPixelToggle;