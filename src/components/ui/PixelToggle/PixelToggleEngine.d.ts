/**
 * PixelToggleEngine.d.ts
 * Type declarations for the framework-agnostic PixelToggle engine.
 */

export interface PixelToggleConstants {
  readonly SCENE_W: number;
  readonly SCENE_H: number;
  readonly TRACK_W: number;
  readonly TRACK_H: number;
  readonly TRACK_R: number;
  readonly TRACK_CX: number;
  readonly TRACK_CY: number;
  readonly DISPLAY_SCALE: number;
  readonly THUMB: number;
  readonly THUMB_R: number;
  readonly THUMB_INSET: number;
  readonly TRAVEL: number;
  readonly CELL: number;
  readonly PIXEL_BASE: number;
  readonly MASK_SIZE: number;
  readonly MAX_PIXELS: number;
  readonly POS_K: number;
  readonly POS_C: number;
  readonly DEFORM_K: number;
  readonly DEFORM_C: number;
  readonly PARTICLE_K: number;
  readonly PARTICLE_C: number;
  readonly THEME_DAY_MS: number;
  readonly THEME_NIGHT_MS: number;
  readonly THEME_RELEASE_MS: number;
  readonly BAND_DELAY_MS: number;
  readonly BAND_DURATION_MS: number;
  readonly BAND_HALF_ARC: number;
  readonly HOVER_RADIUS: number;
  readonly HOVER_MS: number;
  readonly HOVER_FORCE: number;
}

export declare const PIXEL_TOGGLE_CONSTANTS: PixelToggleConstants;

export interface PixelToggleEngineHooks {
  /** Ask the runtime to schedule one animation frame (idempotent). */
  requestFrame?: () => void;
  /** Fired whenever the logical checked state changes (user or programmatic). */
  onCheckedChange?: (checked: boolean) => void;
  /** Fired only for user-caused changes; runtime plays sound + calls public callback. */
  onUserCheckedChange?: (
    checked: boolean,
    meta: { sound: boolean; source: 'pointer' | 'key' | 'click' | 'drag' },
  ) => void;
  /** Fired when press/pending state starts or ends (for cursor styling). */
  onPressedChange?: (pressed: boolean) => void;
  /** Fired when renderer switches between WebGL2 and the Canvas 2D fallback. */
  onModeChange?: (mode: 'webgl' | 'fallback') => void;
}

export interface PixelToggleEngineOptions {
  checked?: boolean;
  reducedMotion?: boolean;
  height?: number;
}

export declare class PixelToggleEngine {
  constructor(
    root: HTMLElement,
    button: HTMLButtonElement,
    glCanvas: HTMLCanvasElement,
    canvas2d: HTMLCanvasElement,
    hooks?: PixelToggleEngineHooks,
    options?: PixelToggleEngineOptions,
  );

  /** Resize backing buffers (DPR-aware, pixel budget ~1.2M) and repaint. */
  resize(cssWidth: number, cssHeight: number, dpr?: number): void;
  /** Adjust logical scene height (width stays 720). */
  setSceneHeight(height: number): void;
  /** Override system reduced-motion preference; settling happens immediately. */
  setReducedMotion(reduced: boolean): void;
  /** Programmatic checked update (prop / follow-system); never fires user callback. */
  setChecked(checked: boolean, options?: { animate?: boolean; now?: number }): void;
  isChecked(): boolean;

  /** Advance simulation to timestamp `now` (rAF / performance.now timebase). */
  step(now: number): void;
  /** Paint the current state if needed. */
  render(): void;
  /** Whether more frames are needed; false means RAF may stop. */
  needsAnimation(now?: number): boolean;

  handlePointerDown(clientX: number, clientY: number, now: number): void;
  handlePointerMove(clientX: number, clientY: number, now: number): void;
  handlePointerUp(clientX: number, clientY: number, now: number): void;
  handlePointerCancel(now: number): void;
  handleHoverMove(clientX: number, clientY: number, now: number): void;
  handleKeyDown(now: number): void;
  handleKeyUp(): void;
  handleDirectClick(now: number): void;

  /** Snap everything to the selected state (page hidden / reduced motion). */
  settleAll(): void;
  /** Release GL resources and detach context listeners. */
  destroy(): void;
}

export default PixelToggleEngine;