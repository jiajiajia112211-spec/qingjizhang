/**
 * PixelToggleEngine.js
 * Framework-agnostic core for the "像素日夜开关" (PixelToggle).
 *
 * Responsibilities:
 *  - Simulation state: theme, thumb position (springs), press / stretch / wall compression,
 *    pixel particles (moon / sun grids + scatter anchors), light-band phase, agitation.
 *  - Rendering: WebGL2 full-scene shader (background + track + frosted glass + refracted
 *    particle mask + light band + glow) with a Canvas 2D fallback renderer.
 *  - Input state machine helpers called by motion-runtime (pointer, keyboard, hover).
 *
 * No DOM access at module evaluation time; DOM references are injected by the runtime.
 */

export const PIXEL_TOGGLE_CONSTANTS = Object.freeze({
  SCENE_W: 720,
  SCENE_H: 540,
  TRACK_W: 520,
  TRACK_H: 272,
  TRACK_R: 86,
  TRACK_CX: 260,
  TRACK_CY: 136,
  DISPLAY_SCALE: 0.83,
  THUMB: 240,
  THUMB_R: 69,
  THUMB_INSET: 16,
  TRAVEL: 248,
  CELL: 6.85,
  PIXEL_BASE: 0.82 * 6.85,
  MASK_SIZE: 256,
  MAX_PIXELS: 1_200_000,
  POS_K: 224,
  POS_C: 15.5,
  DEFORM_K: 420,
  DEFORM_C: 24,
  PARTICLE_K: 340,
  PARTICLE_C: 27,
  THEME_DAY_MS: 100,
  THEME_NIGHT_MS: 70,
  THEME_RELEASE_MS: 140,
  BAND_DELAY_MS: 10,
  BAND_DURATION_MS: 900,
  BAND_HALF_ARC: 0.92,
  HOVER_RADIUS: 49,
  HOVER_MS: 160,
  HOVER_FORCE: 2800,
});

const {
  SCENE_W,
  TRACK_W,
  TRACK_H,
  TRACK_R,
  TRACK_CX,
  TRACK_CY,
  DISPLAY_SCALE,
  THUMB,
  THUMB_R,
  TRAVEL,
  CELL,
  PIXEL_BASE,
  MASK_SIZE,
  MAX_PIXELS,
  POS_K,
  POS_C,
  DEFORM_K,
  DEFORM_C,
  PARTICLE_K,
  PARTICLE_C,
  THEME_DAY_MS,
  THEME_NIGHT_MS,
  THEME_RELEASE_MS,
  BAND_DELAY_MS,
  BAND_DURATION_MS,
  HOVER_RADIUS,
  HOVER_MS,
  HOVER_FORCE,
} = PIXEL_TOGGLE_CONSTANTS;

// ---------------------------------------------------------------------------
// Math helpers
// ---------------------------------------------------------------------------
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};
const easeOutCubic = (t) => {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 3);
};
const logistic = (x) => 1 / (1 + Math.exp(-x));
const wrap01 = (v) => ((v % 1) + 1) % 1;
const rubber = (raw) => {
  if (raw < 0) return -0.05 * Math.pow(-raw, 0.6);
  if (raw > 1) return 1 + 0.05 * Math.pow(raw - 1, 0.6);
  return raw;
};
const sdRoundBox = (px, py, bx, by, r) => {
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r;
};
const makeRng = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
const shuffled = (arr, seed) => {
  const out = arr.slice();
  const rnd = makeRng(seed);
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    const t = out[i];
    out[i] = out[j];
    out[j] = t;
  }
  return out;
};

// ---------------------------------------------------------------------------
// Pixel shapes (moon / sun) — exact formulas from the specification
// ---------------------------------------------------------------------------
function buildMoonCells() {
  const map = new Map();
  for (let y = -8; y <= 8; y += 1) {
    for (let x = -8; x <= 8; x += 1) {
      if (Math.hypot(x, y) <= 6.6) {
        if (Math.hypot(x - 3.3, y + 2.4) > 5.4) {
          map.set(`${x},${y}`, 1);
        } else if (((x + y) % 2 + 2) % 2 === 0) {
          map.set(`${x},${y}`, 0.15);
        }
      }
    }
  }
  const addStar = (x, y, a) => {
    const k = `${x},${y}`;
    map.set(k, Math.max(map.get(k) || 0, a));
  };
  addStar(7, -7, 1);
  addStar(6, -7, 0.45);
  addStar(8, -7, 0.45);
  addStar(7, -8, 0.45);
  addStar(7, -6, 0.45);
  const cells = [];
  map.forEach((a, k) => {
    const [x, y] = k.split(',').map(Number);
    cells.push({ x, y, a });
  });
  return cells;
}

function buildSunCells() {
  const map = new Map();
  for (let y = -8; y <= 8; y += 1) {
    for (let x = -8; x <= 8; x += 1) {
      if (Math.hypot(x, y) <= 3.7) map.set(`${x},${y}`, 1);
    }
  }
  for (let deg = 0; deg < 360; deg += 45) {
    const rad = (deg * Math.PI) / 180;
    const axis = deg % 90 === 0;
    const dists = axis ? [5.6, 6.6, 7.6] : [5.9, 7.2];
    for (const r of dists) {
      const x = Math.round(Math.cos(rad) * r);
      const y = Math.round(Math.sin(rad) * r);
      map.set(`${x},${y}`, 1);
    }
  }
  const cells = [];
  map.forEach((a, k) => {
    const [x, y] = k.split(',').map(Number);
    cells.push({ x, y, a });
  });
  return cells;
}

const MOON_CELLS = shuffled(buildMoonCells(), 1337);
const SUN_CELLS = shuffled(buildSunCells(), 4242);
const PARTICLE_COUNT = Math.max(MOON_CELLS.length, SUN_CELLS.length) + 20; // 111 + 20 = 131

// ---------------------------------------------------------------------------
// GLSL — WebGL2 opaque compositing shader
// ---------------------------------------------------------------------------
const VERT_SRC = `#version 300 es
layout(location = 0) in vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;

uniform vec2 u_res;
uniform vec2 u_scene;
uniform float u_theme;        // 0 = night, 1 = day
uniform vec2 u_thumb;         // thumb center in track-local coordinates
uniform vec2 u_thumbSize;     // current thumb size (track units)
uniform float u_lightPhase;   // 0..1
uniform sampler2D u_mask;

out vec4 outColor;

const float PI = 3.141592653589793;
const float TAU = 6.283185307179586;
const vec2 TRACK_C = vec2(260.0, 136.0);

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

float maskAt(vec2 uv) {
  return texture(u_mask, uv).a;
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}

void main() {
  vec2 pix = gl_FragCoord.xy;
  vec2 frag = vec2(pix.x, u_res.y - pix.y);
  vec2 pScene = (frag / u_res) * u_scene;

  // ---- 1. Background: 140% x 155% elliptical gradient, center 92% -8% ----
  vec2 bgCenter = vec2(0.92 * u_scene.x, -0.08 * u_scene.y);
  vec2 bgRadius = vec2(1.40 * u_scene.x, 1.55 * u_scene.y);
  float rg = clamp(length((pScene - bgCenter) / bgRadius), 0.0, 1.0);
  vec3 bgNight = mix(vec3(0.1294, 0.1294, 0.1373), vec3(0.0510, 0.0510, 0.0549), rg);
  vec3 bgDay = mix(vec3(0.9255, 0.9255, 0.9176), vec3(0.8039, 0.8039, 0.8000), rg);
  vec3 col = mix(bgNight, bgDay, u_theme);

  // Scene -> track-local coordinates (displayed at 0.83 scale, centered)
  vec2 p = (pScene - u_scene * 0.5) / 0.83 + TRACK_C;

  // ---- 2. Track: soft shadow (offset +17px) + near-black / #e6e6e6 fill ----
  float sdT = sdRoundBox(p - TRACK_C, vec2(260.0, 136.0), 86.0);
  float sdShadow = sdRoundBox(p - TRACK_C - vec2(0.0, 17.0), vec2(260.0, 136.0), 86.0);
  float sh = 1.0 - smoothstep(-12.0, 30.0, sdShadow);
  col = mix(col, vec3(0.0), sh * mix(0.62, 0.17, u_theme));

  float ty = clamp((p.y - TRACK_C.y) / 136.0, -1.0, 1.0);
  vec3 trackNight = mix(vec3(0.046, 0.046, 0.051), vec3(0.019, 0.019, 0.022), ty * 0.5 + 0.5);
  vec3 trackDay = mix(vec3(0.929, 0.929, 0.925), vec3(0.866, 0.866, 0.860), ty * 0.5 + 0.5);

  // 1px track border: dark on top, light on bottom
  float edgeT = 1.0 - smoothstep(0.0, 1.45, abs(sdT + 0.55));
  float borderDelta = mix(-0.075, 0.10, ty * 0.5 + 0.5);
  vec3 trackCol = mix(trackNight, trackDay, u_theme) + vec3(borderDelta) * edgeT;
  float inT = smoothstep(0.9, -0.9, sdT);
  col = mix(col, trackCol, inT);

  // ---- 3. Thumb signed distance + normal ----
  vec2 rel = p - u_thumb;
  vec2 thHalf = u_thumbSize * 0.5;
  float thR = min(69.0, min(thHalf.x, thHalf.y) - 1.0);
  float sdTh = sdRoundBox(rel, thHalf, thR);
  float e = 0.65;
  float ddx = sdRoundBox(rel + vec2(e, 0.0), thHalf, thR) - sdRoundBox(rel - vec2(e, 0.0), thHalf, thR);
  float ddy = sdRoundBox(rel + vec2(0.0, e), thHalf, thR) - sdRoundBox(rel - vec2(0.0, e), thHalf, thR);
  vec2 n = normalize(vec2(ddx, ddy) + vec2(1e-5));
  float dIn = max(-sdTh, 0.0);
  float slope = pow(1.0 - clamp(dIn / 31.0, 0.0, 1.0), 2.6);
  float insideTh = smoothstep(0.9, -0.9, sdTh);

  // ---- 4. Particles outside the glass (crisp mask) ----
  vec2 relUv = rel / 256.0 + 0.5;
  float crispOut = maskAt(relUv);
  float glowOut = 0.25 * (
    maskAt(relUv + vec2(7.0 / 256.0, 0.0)) +
    maskAt(relUv - vec2(7.0 / 256.0, 0.0)) +
    maskAt(relUv + vec2(0.0, 7.0 / 256.0)) +
    maskAt(relUv - vec2(0.0, 7.0 / 256.0))
  );
  vec3 particleNight = vec3(1.0, 0.952, 0.845);
  vec3 particleDay = vec3(0.195, 0.195, 0.215);
  float outsideOnly = 1.0 - insideTh;
  col += particleNight * glowOut * 0.42 * (1.0 - u_theme) * outsideOnly;
  col = mix(col, mix(particleNight, particleDay, u_theme), crispOut * outsideOnly);

  // ---- 5. Glass body: night mid-gray -> deep gray, day near-white -> light gray ----
  float tg = clamp((rel.x + rel.y) / (u_thumbSize.x + u_thumbSize.y) + 0.5, 0.0, 1.0);
  vec3 glassNight = mix(vec3(0.320, 0.320, 0.332), vec3(0.105, 0.105, 0.118), tg);
  vec3 glassDay = mix(vec3(0.995, 0.995, 0.990), vec3(0.875, 0.875, 0.865), tg);
  vec3 glass = mix(glassNight, glassDay, u_theme);

  float dirLight = clamp(dot(n, normalize(vec2(-0.7071, -0.7071))), 0.0, 1.0);
  vec2 rn = rel / max(max(abs(rel.x), abs(rel.y)), 1.0);
  float sheen = clamp(dot(rn, normalize(vec2(-1.0, -1.0))), 0.0, 1.0);
  glass += vec3(1.0) * 0.05 * (0.35 + 0.65 * sheen) * (1.0 - smoothstep(0.0, 100.0, dIn)) * mix(0.5, 1.0, u_theme);

  // ---- 6. Refraction through the glass: rel * .945 - n * slope * 47 ----
  vec2 baseRefr = (rel * 0.945 - n * slope * 47.0) / 256.0 + 0.5;
  vec2 chroma = vec2(0.0052, 0.0);
  vec2 uvR = baseRefr + chroma;
  vec2 uvG = baseRefr;
  vec2 uvB = baseRefr - chroma;

  vec2 foX = vec2(4.0 / 256.0, 0.0);
  vec2 foY = vec2(0.0, 4.0 / 256.0);
  float crispR = maskAt(uvR);
  float crispG = maskAt(uvG);
  float crispB = maskAt(uvB);
  float blurR = 0.25 * (maskAt(uvR + foX) + maskAt(uvR - foX) + maskAt(uvR + foY) + maskAt(uvR - foY));
  float blurG = 0.25 * (maskAt(uvG + foX) + maskAt(uvG - foX) + maskAt(uvG + foY) + maskAt(uvG - foY));
  float blurB = 0.25 * (maskAt(uvB + foX) + maskAt(uvB - foX) + maskAt(uvB + foY) + maskAt(uvB - foY));
  float frost = clamp(slope * 0.94, 0.0, 1.0);
  float mR = mix(crispR, blurR, frost);
  float mG = mix(crispG, blurG, frost);
  float mB = mix(crispB, blurB, frost);
  float maskIn = (mR + mG + mB) / 3.0;

  float glowIn = 0.25 * (
    maskAt(uvG + vec2(8.0 / 256.0, 0.0)) +
    maskAt(uvG - vec2(8.0 / 256.0, 0.0)) +
    maskAt(uvG + vec2(0.0, 8.0 / 256.0)) +
    maskAt(uvG - vec2(0.0, 8.0 / 256.0))
  );
  glass += particleNight * glowIn * 0.34 * (1.0 - u_theme);
  glass = mix(glass, mix(particleNight, particleDay, u_theme), maskIn * mix(0.97, 0.96, u_theme));

  // Glass rim: 1px-ish edge + top-left highlight, lower-right subtly darker
  float rim = 1.0 - smoothstep(0.0, 1.7, abs(sdTh + 0.45));
  glass += vec3(1.0) * rim * (0.10 + 0.50 * dirLight) * mix(0.75, 1.0, u_theme);
  glass *= 1.0 - rim * (1.0 - dirLight) * 0.11;

  // ---- 7. Light band around glass ----
  float ang = atan(rel.y, rel.x);
  float cAng = PI * 0.5 - TAU * u_lightPhase;
  float adiff = abs(atan(sin(ang - cAng), cos(ang - cAng)));
  float arcCore = 1.0 - smoothstep(0.64, 0.92, adiff);
  float arcWide = 1.0 - smoothstep(0.82, 1.06, adiff);
  float arcHalo = 1.0 - smoothstep(0.90, 1.46, adiff);

  float beamW = exp(-pow((sdTh - 8.0) / 1.8, 2.0));
  float beamCore = exp(-pow((sdTh - 8.0) / 0.62, 2.0));
  float dOut = max(sdTh, 0.0);
  float haloOut = (0.43 * exp(-dOut / 21.0) + 0.33 * exp(-dOut / 85.0)) * step(0.0, sdTh) * arcHalo;
  float edgeGlow = exp(-abs(sdTh) / 2.8) * arcCore;
  float dInGlow = max(-sdTh, 0.0);
  float innerGlow = (0.34 * exp(-dInGlow / 28.0) + 0.21 * exp(-dInGlow / 73.0)) * arcCore * step(sdTh, 0.0);

  vec3 lightCol = mix(vec3(0.435, 0.525, 1.0), vec3(1.0, 0.659, 0.180), u_theme);
  vec3 coreCol = mix(vec3(0.76, 0.84, 1.0), vec3(1.0, 0.91, 0.70), u_theme);

  // Inner glow inside the glass (before compositing the glass)
  glass += lightCol * innerGlow * mix(1.05, 0.45, u_theme);
  glass += coreCol * innerGlow * 0.10 * (1.0 - u_theme);

  col = mix(col, glass, insideTh);

  // Outer beam + halo + edge glow on top
  float nightW = 1.0 - u_theme;
  float dayW = u_theme;
  col += lightCol * (beamW * arcCore * 1.05 + beamCore * arcCore * 0.55 + haloOut * 0.46 + edgeGlow * 0.42) * nightW;
  col += coreCol * beamCore * arcCore * 0.55 * nightW;

  // Day: amber tints the bright surfaces + additive light core
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  float tintAmt = clamp(arcCore * beamW * 0.55 + haloOut * 0.34 + edgeGlow * 0.15, 0.0, 1.0);
  col = mix(col, lightCol * (0.78 + 0.28 * lum) + vec3(0.06, 0.045, 0.02), tintAmt * dayW);
  col += lightCol * (beamW * arcCore * 0.22 + haloOut * 0.16 + edgeGlow * 0.20) * dayW;
  col += coreCol * beamCore * arcCore * 0.42 * dayW;

  // ---- 8. Fixed fine grain (~2%), never animated by time ----
  float grain = hash21(floor(pix)) - 0.5;
  col += grain * 0.028;

  col = clamp(col, 0.0, 1.0);
  outColor = vec4(col, 1.0);
}
`;

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------
export class PixelToggleEngine {
  /**
   * @param {HTMLElement} root scene root (.pt-root)
   * @param {HTMLButtonElement} button native switch button (.pt-switch)
   * @param {HTMLCanvasElement} glCanvas WebGL2 canvas
   * @param {HTMLCanvasElement} canvas2d Canvas 2D fallback canvas
   * @param {object} hooks { requestFrame, onCheckedChange, onUserCheckedChange, onPressedChange, onModeChange }
   * @param {object} options { checked, reducedMotion, height }
   */
  constructor(root, button, glCanvas, canvas2d, hooks = {}, options = {}) {
    this.root = root;
    this.button = button;
    this.glCanvas = glCanvas;
    this.canvas2d = canvas2d;
    this.hooks = hooks;

    this.sceneW = SCENE_W;
    this.sceneH = this._sanitizeHeight(options.height);
    this.cssW = 0;
    this.cssH = 0;
    this.resW = 0;
    this.resH = 0;
    this.dpr = 1;

    this.checked = !!options.checked; // true = day
    this.reducedMotion = !!options.reducedMotion;
    this.shapeDay = this.checked;

    // Theme value (0 night .. 1 day)
    this.theme = this.checked ? 1 : 0;
    this.themeFrom = this.theme;
    this.themeTo = this.theme;
    this.themeStart = 0;
    this.themeDurMs = 0;
    this.themeActive = false;
    this.themeMode = 'idle'; // idle | transition | follow

    // Thumb position spring (0 night .. 1 day, may overshoot walls)
    this.position = this.checked ? 1 : 0;
    this.positionVel = 0;
    this.positionTarget = this.checked ? 1 : 0;

    // Press / deformation / wall compression
    this.press = 0;
    this.pressTarget = 0;
    this.deform = 0;
    this.deformVel = 0;
    this.wallComp = 0;

    // Light band
    this.phase = this.checked ? 0.5 : 0;
    this.band = {
      mode: 'idle', // idle | run | follow
      from: 0,
      to: 0,
      start: 0,
      delayMs: BAND_DELAY_MS,
      durationMs: BAND_DURATION_MS,
    };

    // Particles excitation
    this.agitation = 0;
    this.time = 0;
    this.lastStepNow = null;
    this.dirty = true;
    this.maskDirty = true;
    this.maskNeedsUpload = true;

    // Pointer interaction state
    this.pointer = {
      pending: false,
      dragging: false,
      startX: 0,
      startY: 0,
      basePos: 0,
      lastT: 0,
      lastMoveT: 0,
      samples: [],
      hoverX: 0,
      hoverY: 0,
      hoverUntil: -1,
    };

    // WebGL state
    this.gl = null;
    this.glRes = null;
    this.glReady = false;
    this.fallbackMode = false;
    this.fallbackCtx = null;

    this._buildMaskCanvas();
    this._buildParticles();
    this._bindGLContextEvents();
    this._initGL();
    this._drawMask();
    this.maskDirty = false;
    this.maskNeedsUpload = true;
    this._syncRootThemeAttr();
  }

  // -------------------------------------------------------------------------
  // Setup
  // -------------------------------------------------------------------------
  _sanitizeHeight(h) {
    const n = Number(h);
    if (!Number.isFinite(n) || n < 240 || n > 1600) return PIXEL_TOGGLE_CONSTANTS.SCENE_H;
    return Math.round(n);
  }

  _buildMaskCanvas() {
    this.maskCanvas = document.createElement('canvas');
    this.maskCanvas.width = MASK_SIZE;
    this.maskCanvas.height = MASK_SIZE;
    this.maskCtx = this.maskCanvas.getContext('2d');
  }

  _buildParticles() {
    const rnd = makeRng(90210);
    const cells = this.shapeDay ? SUN_CELLS : MOON_CELLS;
    const list = [];
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      // Uniform inside ellipse rx=74, ry=63
      const r = Math.sqrt(rnd());
      const theta = rnd() * Math.PI * 2;
      const anchorX = 74 * r * Math.cos(theta);
      const anchorY = 63 * r * Math.sin(theta);
      const cell = i < cells.length ? cells[i] : null;
      const active = !!cell;
      const p = {
        x: active ? cell.x * CELL : anchorX,
        y: active ? cell.y * CELL : anchorY,
        vx: 0,
        vy: 0,
        tx: active ? cell.x * CELL : anchorX,
        ty: active ? cell.y * CELL : anchorY,
        nx: active ? cell.x * CELL : anchorX,
        ny: active ? cell.y * CELL : anchorY,
        alpha: active ? 1 : 0,
        alphaTarget: active ? 1 : 0,
        cellAlpha: active ? cell.a : 0,
        cellX: active ? cell.x * CELL : 0,
        cellY: active ? cell.y * CELL : 0,
        anchorX,
        anchorY,
        active,
        seedA: rnd() * Math.PI * 2,
        seedB: rnd() * Math.PI * 2,
        freqA: 1.6 + rnd() * 1.1,
        freqB: 1.4 + rnd() * 1.1,
      };
      list.push(p);
    }
    this.particles = list;
  }

  _bindGLContextEvents() {
    this._onContextLost = (e) => {
      e.preventDefault();
      this.glReady = false;
      this._setFallback(true);
      this.dirty = true;
      this.maskDirty = true;
      this._requestFrame();
    };
    this._onContextRestored = () => {
      this._initGL();
      this.maskNeedsUpload = true;
      this.maskDirty = true;
      this.dirty = true;
      this._requestFrame();
    };
    this.glCanvas.addEventListener('webglcontextlost', this._onContextLost, false);
    this.glCanvas.addEventListener('webglcontextrestored', this._onContextRestored, false);
  }

  _initGL() {
    const attrs = {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    };
    let gl = this.gl;
    if (!gl) {
      try {
        gl = this.glCanvas.getContext('webgl2', attrs);
      } catch {
        gl = null;
      }
      this.gl = gl;
    }
    if (!gl) {
      this._setFallback(true);
      return false;
    }
    try {
      const vs = this._compile(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = this._compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      const program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) || 'link failed');
      }
      gl.deleteShader(vs);
      gl.deleteShader(fs);

      const vao = gl.createVertexArray();
      const vbo = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      const maskTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, maskTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

      this.glRes = {
        program,
        vao,
        vbo,
        maskTex,
        u: {
          res: gl.getUniformLocation(program, 'u_res'),
          scene: gl.getUniformLocation(program, 'u_scene'),
          theme: gl.getUniformLocation(program, 'u_theme'),
          thumb: gl.getUniformLocation(program, 'u_thumb'),
          thumbSize: gl.getUniformLocation(program, 'u_thumbSize'),
          lightPhase: gl.getUniformLocation(program, 'u_lightPhase'),
          mask: gl.getUniformLocation(program, 'u_mask'),
        },
      };
      gl.useProgram(program);
      if (this.glRes.u.mask) gl.uniform1i(this.glRes.u.mask, 0);
      if (this.resW && this.resH) gl.viewport(0, 0, this.resW, this.resH);
      this.glReady = true;
      this._setFallback(false);
      this.maskNeedsUpload = true;
      return true;
    } catch {
      this.glReady = false;
      this._setFallback(true);
      return false;
    }
  }

  _compile(gl, type, src) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(log || 'shader compile failed');
    }
    return shader;
  }

  _setFallback(on) {
    const next = !!on;
    if (this.fallbackMode === next && this.root.dataset.mode === (next ? 'fallback' : 'webgl')) {
      this.fallbackMode = next;
      return;
    }
    this.fallbackMode = next;
    this.root.dataset.mode = next ? 'fallback' : 'webgl';
    this.root.dataset.fallback = next ? 'true' : 'false';
    this.hooks.onModeChange?.(next ? 'fallback' : 'webgl');
  }

  _syncRootThemeAttr() {
    this.root.dataset.day = this.checked ? 'true' : 'false';
  }

  _requestFrame() {
    this.hooks.requestFrame?.();
  }

  // -------------------------------------------------------------------------
  // Public configuration
  // -------------------------------------------------------------------------
  resize(cssWidth, cssHeight, dpr = 1) {
    if (!cssWidth || !cssHeight) return;
    this.cssW = cssWidth;
    this.cssH = cssHeight;
    this.dpr = dpr || 1;

    const rawScale = this.dpr;
    let scale = rawScale;
    const pixels = cssWidth * cssHeight * scale * scale;
    if (pixels > MAX_PIXELS) scale *= Math.sqrt(MAX_PIXELS / pixels);
    const w = Math.max(1, Math.round(cssWidth * scale));
    const h = Math.max(1, Math.round(cssHeight * scale));
    if (w === this.resW && h === this.resH) return;
    this.resW = w;
    this.resH = h;
    this.glCanvas.width = w;
    this.glCanvas.height = h;
    this.canvas2d.width = w;
    this.canvas2d.height = h;
    if (this.gl && this.glReady) {
      this.gl.viewport(0, 0, w, h);
    }
    this.dirty = true;
    this.maskNeedsUpload = true;
    this.render();
  }

  setSceneHeight(height) {
    const h = this._sanitizeHeight(height);
    if (h === this.sceneH) return;
    this.sceneH = h;
    this.dirty = true;
    this._requestFrame();
  }

  setReducedMotion(reduced) {
    const next = !!reduced;
    if (this.reducedMotion === next) return;
    this.reducedMotion = next;
    if (next) {
      this._settleNow(this.checked);
    }
    this.dirty = true;
    this._requestFrame();
  }

  isChecked() {
    return this.checked;
  }

  /** Programmatic checked update (prop / follow-system). Never emits onCheckedChange. */
  setChecked(checked, { animate = true, now = performance.now() } = {}) {
    const next = !!checked;
    if (next === this.checked) return;
    if (this.pointer.pending || this.pointer.dragging) {
      // A pointer interaction owns the switch right now; finish it without fighting the user.
      this.pointer.pending = false;
      this.pointer.dragging = false;
      this.pressTarget = 0;
      this.hooks.onPressedChange?.(false);
    }
    this.checked = next;
    this._syncRootThemeAttr();
    this.hooks.onCheckedChange?.(next);

    this.positionTarget = next ? 1 : 0;
    if (this.reducedMotion || !animate) {
      this._settleNow(next);
      this._requestFrame();
      return;
    }
    const duration = next ? THEME_DAY_MS : THEME_NIGHT_MS;
    this._startThemeTransition(next ? 1 : 0, duration, now);
    this._startBandRun(next, now);
    this.agitation = Math.max(this.agitation, 0.18);
    this.dirty = true;
    this._requestFrame();
  }

  // -------------------------------------------------------------------------
  // Input state machine (called by runtime)
  // -------------------------------------------------------------------------
  _toTrack(clientX, clientY) {
    const rect = this.root.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: 0, y: 0, sx: 0, sy: 0 };
    const sx = ((clientX - rect.left) / rect.width) * this.sceneW;
    const sy = ((clientY - rect.top) / rect.height) * this.sceneH;
    return {
      sx,
      sy,
      x: (sx - this.sceneW / 2) / DISPLAY_SCALE + TRACK_CX,
      y: (sy - this.sceneH / 2) / DISPLAY_SCALE + TRACK_CY,
    };
  }

  handlePointerDown(clientX, clientY, now) {
    if (this.pointer.pending || this.pointer.dragging) return;
    const pt = this._toTrack(clientX, clientY);
    this.pointer.pending = true;
    this.pointer.dragging = false;
    this.pointer.startX = pt.x;
    this.pointer.startY = pt.y;
    this.pointer.basePos = clamp(this.position, 0, 1);
    this.pointer.lastT = now;
    this.pointer.lastMoveT = now;
    this.pointer.samples = [{ t: now, sx: pt.sx }];
    this.pressTarget = 1;
    if (this.reducedMotion) this.press = 1;
    this.agitation = Math.max(this.agitation, 0.35);
    this.hooks.onPressedChange?.(true);
    this.dirty = true;
    this._requestFrame();
  }

  handlePointerMove(clientX, clientY, now) {
    if (!this.pointer.pending && !this.pointer.dragging) return;
    const pt = this._toTrack(clientX, clientY);
    if (!this.pointer.dragging) {
      const dxScene = (pt.x - this.pointer.startX) * DISPLAY_SCALE;
      if (Math.abs(dxScene) > 3) {
        this.pointer.dragging = true;
        this.pointer.pending = false;
        this.pointer.basePos = clamp(this.position, 0, 1);
        this.pressTarget = 0;
        if (this.reducedMotion) this.press = 0;
        this.hooks.onPressedChange?.(false);
        this._beginBandFollow();
        this.agitation = Math.max(this.agitation, 0.4);
      }
    }
    if (this.pointer.dragging) {
      const dx = pt.x - this.pointer.startX;
      const raw = this.pointer.basePos + dx / TRAVEL;
      const pos = rubber(raw);
      const prev = this.position;
      const dtMs = Math.max(4, now - this.pointer.lastT);
      const instVel = clamp((pos - prev) / (dtMs / 1000), -10, 10);
      this.position = pos;
      this.positionVel = lerp(this.positionVel, instVel, 0.5);
      this.pointer.lastT = now;
      this.pointer.lastMoveT = now;
      this.pointer.samples.push({ t: now, sx: pt.sx });
      while (this.pointer.samples.length > 2 && now - this.pointer.samples[0].t > 120) {
        this.pointer.samples.shift();
      }
      if (this.reducedMotion) {
        this.theme = logistic((this.position - 0.5) / 0.07);
        const shapeDay = this.theme >= 0.5;
        if (shapeDay !== this.shapeDay) this._assignShape(shapeDay, true);
      }
      const speed = Math.abs(instVel);
      if (speed > 1.1) {
        this.agitation = Math.max(this.agitation, Math.min(0.82, 0.22 + (speed - 1.1) * 0.24));
      }
      this.dirty = true;
      this._requestFrame();
    }
  }

  handlePointerUp(clientX, clientY, now) {
    if (!this.pointer.pending && !this.pointer.dragging) return;
    const wasDragging = this.pointer.dragging;
    this.pointer.pending = false;
    this.pointer.dragging = false;
    this.pressTarget = 0;
    this.hooks.onPressedChange?.(false);

    if (!wasDragging) {
      if (this.reducedMotion) this.press = 0;
      this._userToggle(now, { source: 'pointer', sound: true });
      return;
    }

    // Fling velocity from recent samples (scene logical px / ms)
    let vel = 0;
    const samples = this.pointer.samples;
    if (samples.length >= 2) {
      const last = samples[samples.length - 1];
      if (now - last.t <= 90) {
        let first = samples[0];
        for (const s of samples) {
          if (s.t >= now - 100) {
            first = s;
            break;
          }
        }
        const dt = last.t - first.t;
        if (dt > 0) vel = (last.sx - first.sx) / dt;
      }
    }
    const fling = Math.abs(vel) > 0.6;
    let finalPos;
    if (fling) finalPos = vel > 0 ? 1 : 0;
    else finalPos = this.position >= 0.5 ? 1 : 0;
    const finalChecked = finalPos === 1;

    this.positionTarget = finalPos;
    this.positionVel = fling ? clamp((vel / DISPLAY_SCALE / TRAVEL) * 1000, -6, 6) : 0;
    this._beginBandFollow();
    this.agitation = Math.max(this.agitation, 0.32);

    if (this.reducedMotion) {
      this._applyCheckedValue(finalChecked, { user: true, sound: false, source: 'drag' });
      this._settleNow(finalChecked);
    } else {
      this._startThemeTransition(finalChecked ? 1 : 0, THEME_RELEASE_MS, now);
      this._applyCheckedValue(finalChecked, { user: true, sound: false, source: 'drag' });
    }
    this.dirty = true;
    this._requestFrame();
  }

  handlePointerCancel(now) {
    if (!this.pointer.pending && !this.pointer.dragging) return;
    this.pointer.pending = false;
    this.pointer.dragging = false;
    this.pressTarget = 0;
    this.hooks.onPressedChange?.(false);

    const target = this.checked ? 1 : 0;
    this.positionTarget = target;
    this.positionVel = 0;
    this._beginBandFollow();
    this.agitation = Math.max(this.agitation, 0.2);
    if (this.reducedMotion) {
      this._settleNow(this.checked);
    } else {
      this._startThemeTransition(target, THEME_RELEASE_MS, now);
    }
    this.dirty = true;
    this._requestFrame();
  }

  handleHoverMove(clientX, clientY, now) {
    if (this.reducedMotion) return;
    const pt = this._toTrack(clientX, clientY);
    this.pointer.hoverX = pt.x;
    this.pointer.hoverY = pt.y;
    this.pointer.hoverUntil = now + HOVER_MS;
    let near = false;
    const r2 = HOVER_RADIUS * HOVER_RADIUS;
    const geo = this._geometry();
    for (const p of this.particles) {
      if (!p.active && p.alpha < 0.02) continue;
      // Particles live in thumb-local space; the hover point is in track coordinates.
      const dx = p.x + geo.cx - pt.x;
      const dy = p.y + geo.cy - pt.y;
      if (dx * dx + dy * dy < r2) {
        near = true;
        break;
      }
    }
    if (near) this._requestFrame();
  }

  handleKeyDown(now) {
    this._userToggle(now, { source: 'key', sound: true });
  }

  handleKeyUp() {
    this.pressTarget = 0;
    this._requestFrame();
  }

  handleDirectClick(now) {
    if (this.pointer.pending || this.pointer.dragging) return;
    this._userToggle(now, { source: 'click', sound: true });
  }

  _userToggle(now, meta) {
    const next = !this.checked;
    if (this.press < 0.65) this.press = 0.65;
    this.pressTarget = 0;
    this.positionTarget = next ? 1 : 0;
    this._applyCheckedValue(next, { user: true, sound: meta.sound !== false, source: meta.source });

    if (this.reducedMotion) {
      this._settleNow(next);
      this.dirty = true;
      this._requestFrame();
      return;
    }

    const duration = next ? THEME_DAY_MS : THEME_NIGHT_MS;
    this._startThemeTransition(next ? 1 : 0, duration, now);
    this._startBandRun(next, now);
    this.agitation = Math.max(this.agitation, 0.55);
    this.dirty = true;
    this._requestFrame();
  }

  _applyCheckedValue(next, { user, sound, source }) {
    const changed = this.checked !== next;
    if (!changed) return;
    this.checked = next;
    this._syncRootThemeAttr();
    this.hooks.onCheckedChange?.(next);
    if (user) this.hooks.onUserCheckedChange?.(next, { sound: !!sound, source });
  }

  // -------------------------------------------------------------------------
  // Theme / band transitions
  // -------------------------------------------------------------------------
  _startThemeTransition(toTheme, durationMs, now) {
    this.themeFrom = this.theme;
    this.themeTo = toTheme;
    this.themeStart = now;
    this.themeDurMs = durationMs;
    if (durationMs <= 0 || Math.abs(toTheme - this.theme) < 1e-5) {
      this.theme = toTheme;
      this.themeActive = false;
      this.themeMode = 'idle';
      const shapeDay = this.theme >= 0.5;
      if (shapeDay !== this.shapeDay) this._assignShape(shapeDay, this.reducedMotion);
      return;
    }
    this.themeActive = true;
    this.themeMode = 'transition';
  }

  _startBandRun(checked, now) {
    const cur = this.phase;
    const base = checked ? 0.5 : 0;
    const n = Math.max(0, Math.ceil(cur + 0.1 - base));
    const to = base + n;
    this.band = {
      mode: 'run',
      from: cur,
      to,
      start: now,
      delayMs: BAND_DELAY_MS,
      durationMs: BAND_DURATION_MS,
    };
  }

  _beginBandFollow() {
    this.phase = wrap01(this.phase);
    this.band.mode = 'follow';
  }

  // -------------------------------------------------------------------------
  // Shape / particle target reassignment
  // -------------------------------------------------------------------------
  _assignShape(isDay, instant) {
    this.shapeDay = isDay;
    const cells = isDay ? SUN_CELLS : MOON_CELLS;
    for (let i = 0; i < this.particles.length; i += 1) {
      const p = this.particles[i];
      const cell = i < cells.length ? cells[i] : null;
      if (cell) {
        const wasActive = p.active && p.alpha > 0.02;
        p.active = true;
        p.cellX = cell.x * CELL;
        p.cellY = cell.y * CELL;
        p.cellAlpha = cell.a;
        p.alphaTarget = 1;
        if (instant) {
          p.x = p.cellX;
          p.y = p.cellY;
          p.vx = 0;
          p.vy = 0;
          p.alpha = 1;
          p.tx = p.cellX;
          p.ty = p.cellY;
        } else if (!wasActive) {
          p.x = p.anchorX;
          p.y = p.anchorY;
          p.vx = 0;
          p.vy = 0;
          p.alpha = 0;
        }
      } else {
        p.active = false;
        p.alphaTarget = 0;
        if (instant) {
          p.alpha = 0;
          p.x = p.anchorX;
          p.y = p.anchorY;
          p.vx = 0;
          p.vy = 0;
          p.tx = p.anchorX;
          p.ty = p.anchorY;
        }
      }
    }
    this.maskDirty = true;
    this.dirty = true;
  }

  _scatter() {
    const themeScatter = clamp(1 - Math.abs(2 * this.theme - 1) * 1.6, 0, 1);
    return Math.max(this.agitation, themeScatter);
  }

  _settleNow(checked) {
    this.checked = !!checked;
    this._syncRootThemeAttr();
    this.theme = this.checked ? 1 : 0;
    this.themeFrom = this.theme;
    this.themeTo = this.theme;
    this.themeActive = false;
    this.themeMode = 'idle';
    this.position = this.checked ? 1 : 0;
    this.positionVel = 0;
    this.positionTarget = this.position;
    this.press = 0;
    this.pressTarget = 0;
    this.deform = 0;
    this.deformVel = 0;
    this.wallComp = 0;
    this.agitation = 0;
    this.phase = this.checked ? 0.5 : 0;
    this.band.mode = 'idle';
    this.pointer.pending = false;
    this.pointer.dragging = false;
    this.pointer.samples = [];
    this._assignShape(this.checked, true);
    for (const p of this.particles) {
      p.vx = 0;
      p.vy = 0;
      p.alpha = p.active ? 1 : 0;
      p.x = p.active ? p.cellX : p.anchorX;
      p.y = p.active ? p.cellY : p.anchorY;
      p.tx = p.x;
      p.ty = p.y;
    }
    this.maskDirty = true;
    this.dirty = true;
  }

  /** Stop all motion immediately and land on the selected state (page hidden / reduced motion). */
  settleAll() {
    this._settleNow(this.checked);
    this.hooks.onPressedChange?.(false);
    this.lastStepNow = null;
    this._requestFrame();
  }

  // -------------------------------------------------------------------------
  // Simulation step
  // -------------------------------------------------------------------------
  step(now) {
    const dt = this.lastStepNow == null ? 0 : clamp((now - this.lastStepNow) / 1000, 0, 0.033);
    this.lastStepNow = now;
    if (dt > 0) this.time += dt;

    // Agitation decay 7/s
    if (this.agitation > 0) {
      this.agitation *= Math.exp(-7 * dt);
      if (this.agitation < 0.0015) this.agitation = 0;
    }

    // Theme
    if (this.themeActive) {
      const p = clamp((now - this.themeStart) / Math.max(1, this.themeDurMs), 0, 1);
      this.theme = lerp(this.themeFrom, this.themeTo, smoothstep(p));
      if (p >= 1) {
        this.theme = this.themeTo;
        this.themeActive = false;
        this.themeMode = 'idle';
      }
    } else if (this.themeMode === 'follow') {
      const target = logistic((this.position - 0.5) / 0.07);
      if (this.reducedMotion) this.theme = target;
      else {
        this.theme += (target - this.theme) * (1 - Math.exp(-14 * dt));
        if (Math.abs(target - this.theme) < 0.0004) this.theme = target;
      }
    }
    const shapeDay = this.theme >= 0.5;
    if (shapeDay !== this.shapeDay) this._assignShape(shapeDay, this.reducedMotion);

    // Thumb position spring (4 substeps, stiffness 224, damping 15.5)
    if (!this.pointer.dragging) {
      if (this.reducedMotion) {
        this.position = this.positionTarget;
        this.positionVel = 0;
      } else {
        const sub = 4;
        const h = dt / sub;
        if (dt > 0) {
          for (let i = 0; i < sub; i += 1) {
            const a = -POS_K * (this.position - this.positionTarget) - POS_C * this.positionVel;
            this.positionVel += a * h;
            this.position += this.positionVel * h;
          }
        }
        if (
          Math.abs(this.position - this.positionTarget) < 0.0008 &&
          Math.abs(this.positionVel) < 0.018
        ) {
          this.position = this.positionTarget;
          this.positionVel = 0;
        }
      }
    } else if (dt > 0 && now - this.pointer.lastMoveT > 55) {
      this.positionVel *= Math.exp(-16 * dt);
    }

    // Wall compression target from spring / rubber overshoot
    const overflow = this.position < 0 ? -this.position : this.position > 1 ? this.position - 1 : 0;
    const wallTarget = Math.min(0.16, overflow * 1.12);
    if (this.reducedMotion) {
      this.wallComp = wallTarget;
    } else {
      const kw = 1 - Math.exp(-30 * dt);
      this.wallComp += (wallTarget - this.wallComp) * kw;
      if (wallTarget === 0 && this.wallComp < 0.0006) this.wallComp = 0;
    }

    // Press: down chases at 30/s, release at 21/s
    if (this.reducedMotion) {
      this.press = this.pressTarget;
    } else if (this.press !== this.pressTarget) {
      const rate = this.pressTarget > this.press ? 30 : 21;
      this.press += (this.pressTarget - this.press) * (1 - Math.exp(-rate * dt));
      if (Math.abs(this.pressTarget - this.press) < 0.0015) this.press = this.pressTarget;
    }

    // Stretch spring (stiffness 420, damping 24); target = min(.18, |v|*.024)
    const deformTarget = Math.min(0.18, Math.abs(this.positionVel) * 0.024);
    if (this.reducedMotion) {
      this.deform = 0;
      this.deformVel = 0;
    } else {
      const sub = 2;
      const h = dt / sub;
      if (dt > 0) {
        for (let i = 0; i < sub; i += 1) {
          const a = -DEFORM_K * (this.deform - deformTarget) - DEFORM_C * this.deformVel;
          this.deformVel += a * h;
          this.deform += this.deformVel * h;
        }
      }
      this.deform = clamp(this.deform, 0, 0.22);
      if (
        deformTarget === 0 &&
        Math.abs(this.deform) < 0.0006 &&
        Math.abs(this.deformVel) < 0.008
      ) {
        this.deform = 0;
        this.deformVel = 0;
      }
    }

    // Light band
    this._stepBand(now, dt);

    // Particles
    this._stepParticles(dt, now);

    this.maskDirty = true;
    this.dirty = true;
  }

  _stepBand(now, dt) {
    const b = this.band;
    if (b.mode === 'run') {
      const t = now - (b.start + b.delayMs);
      if (t < 0) return;
      const p = clamp(t / b.durationMs, 0, 1);
      this.phase = lerp(b.from, b.to, easeOutCubic(p));
      if (p >= 1) {
        this.phase = wrap01(b.to);
        b.mode = 'idle';
      }
    } else if (b.mode === 'follow') {
      const target = clamp(this.position, 0, 1) * 0.5;
      if (this.reducedMotion) {
        this.phase = target;
      } else {
        this.phase += (target - this.phase) * (1 - Math.exp(-18 * dt));
        if (Math.abs(target - this.phase) < 0.0006) this.phase = target;
      }
    }
  }

  _stepParticles(dt, now) {
    const scatter = this._scatter();
    const t = this.time;
    const mouseActive = now < this.pointer.hoverUntil;
    const geo = this._geometry();
    const mx = this.pointer.hoverX - geo.cx; // hover point in thumb-local coordinates
    const my = this.pointer.hoverY - geo.cy;
    const hoverR2 = HOVER_RADIUS * HOVER_RADIUS;

    for (const p of this.particles) {
      // Target between cell and anchor + sinusoidal scatter jitter (amplitude 6 * scatter)
      let targetX;
      let targetY;
      if (p.active) {
        targetX = lerp(p.cellX, p.anchorX, scatter);
        targetY = lerp(p.cellY, p.anchorY, scatter);
        if (scatter > 0.001) {
          targetX += Math.sin(t * p.freqA + p.seedA) * 6 * scatter;
          targetY += Math.cos(t * p.freqB + p.seedB) * 6 * scatter;
        }
      } else {
        targetX = p.anchorX;
        targetY = p.anchorY;
      }
      p.tx = targetX;
      p.ty = targetY;

      const alphaTarget = p.active ? 1 : 0;
      p.alphaTarget = alphaTarget;

      if (this.reducedMotion) {
        p.x = targetX;
        p.y = targetY;
        p.vx = 0;
        p.vy = 0;
        p.alpha = alphaTarget;
        continue;
      }

      // Axis spring stiffness 340, damping 27, plus optional radial mouse force
      const sub = 2;
      const h = dt / sub;
      if (dt > 0) {
        for (let s = 0; s < sub; s += 1) {
          let ax = -PARTICLE_K * (p.x - targetX) - PARTICLE_C * p.vx;
          let ay = -PARTICLE_K * (p.y - targetY) - PARTICLE_C * p.vy;
          if (mouseActive) {
            const dx = p.x - mx;
            const dy = p.y - my;
            const d2 = dx * dx + dy * dy;
            if (d2 < hoverR2 && d2 > 0.04) {
              const d = Math.sqrt(d2);
              const f = HOVER_FORCE * (1 - d / HOVER_RADIUS);
              ax += (f * dx) / d;
              ay += (f * dy) / d;
            }
          }
          p.vx += ax * h;
          p.vy += ay * h;
          p.x += p.vx * h;
          p.y += p.vy * h;
        }
      }

      // Alpha chases target: appear 9/s, fade 12/s
      if (p.alpha !== p.alphaTarget) {
        const rate = p.alphaTarget > p.alpha ? 9 : 12;
        p.alpha += (p.alphaTarget - p.alpha) * (1 - Math.exp(-rate * dt));
        if (Math.abs(p.alphaTarget - p.alpha) < 0.008) p.alpha = p.alphaTarget;
      }

      // Settle snap once scatter is gone and the particle is resting on its grid / anchor
      if (
        scatter < 0.0015 &&
        !mouseActive &&
        Math.abs(p.x - targetX) < 0.06 &&
        Math.abs(p.y - targetY) < 0.06 &&
        Math.hypot(p.vx, p.vy) < 0.9
      ) {
        p.x = targetX;
        p.y = targetY;
        p.vx = 0;
        p.vy = 0;
      }
    }
  }

  /** True while any motion or scatter still needs frames. */
  needsAnimation(now = performance.now()) {
    if (this.themeActive) return true;
    if (this.pointer.dragging) {
      // While dragging, keep rendering if theme/band/particles settle; pointermove requests frames.
      if (this.themeMode === 'follow' && !this.reducedMotion) return true;
    }
    if (!this.pointer.dragging) {
      if (!this.reducedMotion) {
        if (Math.abs(this.position - this.positionTarget) > 0.0008) return true;
        if (Math.abs(this.positionVel) > 0.018) return true;
      }
    }
    if (this.press !== this.pressTarget) return true;
    if (this.deform !== 0 || this.deformVel !== 0) return true;
    if (this.wallComp !== 0) return true;
    if (this.band.mode === 'run') return true;
    if (this.band.mode === 'follow') {
      const target = clamp(this.position, 0, 1) * 0.5;
      if (Math.abs(this.phase - target) > 0.0006) return true;
    }
    if (this.agitation > 0) return true;
    if (this._scatter() > 0.0015) return true;
    for (const p of this.particles) {
      if (Math.abs(p.alpha - p.alphaTarget) > 0.008) return true;
      if (p.vx !== 0 || p.vy !== 0) return true;
      if (Math.abs(p.x - p.tx) > 0.06 || Math.abs(p.y - p.ty) > 0.06) return true;
    }
    return false;
  }

  // -------------------------------------------------------------------------
  // Geometry & mask
  // -------------------------------------------------------------------------
  _geometry() {
    const pressScale = 1 - 0.055 * this.press;
    let w = THUMB * pressScale * (1 + this.deform) * (1 - this.wallComp);
    let h = THUMB * pressScale * (1 - 0.45 * this.deform) * (1 + 0.42 * this.wallComp);
    w = Math.max(THUMB * 0.55, w);
    h = Math.max(THUMB * 0.55, h);

    let cx = 16 + THUMB / 2 + clamp(this.position, 0, 1) * TRAVEL;
    if (this.position < 0) cx = 16 + w / 2; // fix outer left edge at the inner wall
    else if (this.position > 1) cx = TRACK_W - 16 - w / 2; // fix outer right edge

    return { cx, cy: TRACK_CY, w, h };
  }

  _drawMask() {
    const ctx = this.maskCtx;
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, MASK_SIZE, MASK_SIZE);
    const scatter = this._scatter();
    const half = MASK_SIZE / 2;
    for (const p of this.particles) {
      const a = clamp(p.alpha * p.cellAlpha, 0, 1);
      if (a <= 0.004) continue;
      const speed = Math.hypot(p.vx, p.vy);
      const speedShrink = clamp(speed / 260, 0, 1) * 0.35;
      const scatterShrink = clamp(scatter, 0, 1) * 0.35;
      const side = Math.max(1.4, PIXEL_BASE * Math.max(0.3, 1 - speedShrink - scatterShrink));
      const x = Math.round(half + p.x - side / 2);
      const y = Math.round(half + p.y - side / 2);
      const s = Math.max(1, Math.round(side));
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillRect(x, y, s, s);
    }
    this.maskDirty = false;
    this.maskNeedsUpload = true;
  }

  // -------------------------------------------------------------------------
  // Rendering
  // -------------------------------------------------------------------------
  render() {
    if (!this.resW || !this.resH) return;
    if (this.maskDirty) this._drawMask();
    if (this.fallbackMode || !this.glReady || !this.gl || this.gl.isContextLost?.()) {
      this._drawFallback();
    } else {
      this._drawGL();
    }
    this.dirty = false;
  }

  _drawGL() {
    const gl = this.gl;
    const R = this.glRes;
    if (!gl || !R || !this.glReady) return;

    gl.viewport(0, 0, this.resW, this.resH);
    gl.useProgram(R.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, R.maskTex);
    if (this.maskNeedsUpload) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.maskCanvas);
      this.maskNeedsUpload = false;
    }

    const geo = this._geometry();
    const u = R.u;
    gl.uniform2f(u.res, this.resW, this.resH);
    gl.uniform2f(u.scene, this.sceneW, this.sceneH);
    gl.uniform1f(u.theme, this.theme);
    gl.uniform2f(u.thumb, geo.cx, geo.cy);
    gl.uniform2f(u.thumbSize, geo.w, geo.h);
    gl.uniform1f(u.lightPhase, wrap01(this.phase));

    gl.bindVertexArray(R.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  // -------------------------------------------------------------------------
  // Canvas 2D fallback renderer
  // -------------------------------------------------------------------------
  _ensureFallbackCtx() {
    if (!this.fallbackCtx) {
      this.fallbackCtx = this.canvas2d.getContext('2d');
    }
    return this.fallbackCtx;
  }

  _drawFallback() {
    const ctx = this._ensureFallbackCtx();
    if (!ctx) return;
    const W = this.sceneW;
    const H = this.sceneH;
    const sx = this.resW / W;
    const sy = this.resH / H;
    const theme = this.theme;
    const warm = theme < 0.5;
    const geo = this._geometry();

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, this.resW, this.resH);
    ctx.setTransform(sx, 0, 0, sy, 0, 0);

    // Background elliptical gradient (140% x 155% at 92% -8%)
    ctx.fillStyle = warm ? '#0d0d0e' : '#cdcdcc';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(0.92 * W, -0.08 * H);
    ctx.scale(1.4 * W, 1.55 * H);
    const bg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    if (warm) {
      bg.addColorStop(0, '#212123');
      bg.addColorStop(1, '#0d0d0e');
    } else {
      bg.addColorStop(0, '#ececea');
      bg.addColorStop(1, '#cdcdcc');
    }
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, 0, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Enter track-local drawing space
    ctx.save();
    ctx.translate(W / 2 - TRACK_CX * DISPLAY_SCALE, H / 2 - TRACK_CY * DISPLAY_SCALE);
    ctx.scale(DISPLAY_SCALE, DISPLAY_SCALE);

    // Track shadow + fill
    ctx.save();
    ctx.shadowColor = warm ? 'rgba(0,0,0,0.66)' : 'rgba(0,0,0,0.17)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 17;
    ctx.fillStyle = warm ? '#0a0a0c' : '#e6e6e3';
    this._rr(ctx, 0, 0, TRACK_W, TRACK_H, TRACK_R);
    ctx.fill();
    ctx.restore();

    const tg = ctx.createLinearGradient(0, 0, 0, TRACK_H);
    if (warm) {
      tg.addColorStop(0, '#101013');
      tg.addColorStop(1, '#070709');
    } else {
      tg.addColorStop(0, '#eeeeea');
      tg.addColorStop(1, '#dcdcd8');
    }
    ctx.fillStyle = tg;
    this._rr(ctx, 0, 0, TRACK_W, TRACK_H, TRACK_R);
    ctx.fill();

    const borderG = ctx.createLinearGradient(0, 0, 0, TRACK_H);
    borderG.addColorStop(0, warm ? 'rgba(0,0,0,0.65)' : 'rgba(0,0,0,0.16)');
    borderG.addColorStop(1, warm ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.88)');
    ctx.strokeStyle = borderG;
    ctx.lineWidth = 1;
    this._rr(ctx, 0.5, 0.5, TRACK_W - 1, TRACK_H - 1, TRACK_R - 0.5);
    ctx.stroke();

    // Thumb glass body
    const halfW = geo.w / 2;
    const halfH = geo.h / 2;
    const thR = Math.min(THUMB_R, Math.min(halfW, halfH) - 1);
    const gx = geo.cx - halfW;
    const gy = geo.cy - halfH;
    const glassG = ctx.createLinearGradient(gx, gy, gx + geo.w, gy + geo.h);
    if (warm) {
      glassG.addColorStop(0, '#56565c');
      glassG.addColorStop(1, '#1c1c20');
    } else {
      glassG.addColorStop(0, '#ffffff');
      glassG.addColorStop(1, '#e2e2dd');
    }
    ctx.fillStyle = glassG;
    this._rr(ctx, gx, gy, geo.w, geo.h, thR);
    ctx.fill();

    // Particles (crisp over glass in fallback)
    const scatter = this._scatter();
    for (const p of this.particles) {
      const a = clamp(p.alpha * p.cellAlpha, 0, 1);
      if (a <= 0.004) continue;
      const speed = Math.hypot(p.vx, p.vy);
      const shrink = 1 - clamp(speed / 260, 0, 1) * 0.35 - clamp(scatter, 0, 1) * 0.35;
      const side = PIXEL_BASE * Math.max(0.3, shrink);
      const px = geo.cx + p.x - side / 2;
      const py = geo.cy + p.y - side / 2;
      ctx.save();
      ctx.globalAlpha = a;
      if (warm) {
        ctx.shadowColor = 'rgba(255,226,170,0.9)';
        ctx.shadowBlur = 6;
        ctx.fillStyle = '#fff3d8';
      } else {
        ctx.fillStyle = '#333338';
      }
      ctx.fillRect(px, py, side, side);
      ctx.restore();
    }

    // Light band: sample outer contour (+8px) and inner glass contour, 4 layered strokes
    const centerAng = Math.PI / 2 - Math.PI * 2 * wrap01(this.phase);
    const arcPts = (offset, count = 44) => {
      const hw = halfW + offset;
      const hh = halfH + offset;
      const rr = Math.min(thR + offset, Math.min(hw, hh) - 0.1);
      const pts = [];
      for (let i = 0; i <= count; i += 1) {
        const a = centerAng - 0.92 + (1.84 * i) / count;
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        let lo = 0;
        let hi = Math.max(hw, hh) * 1.6;
        for (let k = 0; k < 18; k += 1) {
          const mid = (lo + hi) / 2;
          if (sdRoundBox(dx * mid, dy * mid, hw, hh, rr) < 0) lo = mid;
          else hi = mid;
        }
        const R = (lo + hi) / 2;
        pts.push([geo.cx + dx * R, geo.cy + dy * R]);
      }
      return pts;
    };
    const drawPath = (pts) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
    };
    const outerPts = arcPts(8);
    const innerPts = arcPts(0);

    // 1) Inner glow, clipped to the glass so the halo never paints over the pixels.
    ctx.save();
    this._rr(ctx, gx, gy, geo.w, geo.h, thR);
    ctx.clip();
    ctx.globalCompositeOperation = warm ? 'lighter' : 'source-over';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const innerLayers = warm
      ? [
          [30, 0.12, '111,134,255'],
          [12, 0.18, '128,150,255'],
        ]
      : [
          [30, 0.1, '255,168,46'],
          [12, 0.16, '255,168,46'],
        ];
    for (const [w, alpha, rgb] of innerLayers) {
      drawPath(innerPts);
      ctx.strokeStyle = `rgba(${rgb},${alpha})`;
      ctx.lineWidth = w;
      ctx.stroke();
    }
    ctx.restore();

    // 2) Outer halo layers (64 / 18 / 9 px). When Canvas 2D filters are available they
    // are blurred so the halo reads as a soft falloff rather than a hard bracket.
    ctx.save();
    ctx.globalCompositeOperation = warm ? 'lighter' : 'source-over';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const canBlur = typeof ctx.filter === 'string';
    const outerLayers = warm
      ? [
          [64, 0.05, '111,134,255', 26],
          [18, 0.19, '111,134,255', 9],
          [9, 0.34, '128,150,255', 2.5],
        ]
      : [
          [64, 0.045, '255,168,46', 26],
          [18, 0.15, '255,168,46', 9],
          [9, 0.3, '255,168,46', 2.5],
        ];
    for (const [w, alpha, rgb, blur] of outerLayers) {
      ctx.filter = canBlur && blur > 0 ? `blur(${blur}px)` : 'none';
      drawPath(outerPts);
      ctx.strokeStyle = `rgba(${rgb},${alpha})`;
      ctx.lineWidth = w;
      ctx.stroke();
    }
    if (canBlur) ctx.filter = 'none';
    ctx.restore();

    // 3) Crisp beam core (3.5px + thin highlight) centred ~8px outside the glass.
    ctx.save();
    ctx.globalCompositeOperation = warm ? 'lighter' : 'source-over';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const coreLayers = warm
      ? [
          [3.5, 0.95, '181,196,255'],
          [1.4, 0.8, '236,241,255'],
        ]
      : [
          [3.5, 0.92, '255,190,92'],
          [1.4, 0.75, '255,240,205'],
        ];
    for (const [w, alpha, rgb] of coreLayers) {
      drawPath(outerPts);
      ctx.strokeStyle = `rgba(${rgb},${alpha})`;
      ctx.lineWidth = w;
      ctx.stroke();
    }
    ctx.restore();

    // Rim highlight (top-left stronger)
    const rimG = ctx.createLinearGradient(gx, gy, gx + geo.w, gy + geo.h);
    rimG.addColorStop(0, warm ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.96)');
    rimG.addColorStop(0.5, warm ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.45)');
    rimG.addColorStop(1, warm ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.10)');
    ctx.strokeStyle = rimG;
    ctx.lineWidth = 1.5;
    this._rr(ctx, gx + 0.8, gy + 0.8, geo.w - 1.6, geo.h - 1.6, Math.max(1, thR - 0.8));
    ctx.stroke();

    ctx.restore();
  }

  _rr(ctx, x, y, w, h, r, begin = true) {
    const rr = Math.min(r, w / 2, h / 2);
    if (begin) ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.arcTo(x + w, y, x + w, y + rr, rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
    ctx.lineTo(x + rr, y + h);
    ctx.arcTo(x, y + h, x, y + h - rr, rr);
    ctx.lineTo(x, y + rr);
    ctx.arcTo(x, y, x + rr, y, rr);
    ctx.closePath();
  }

  // -------------------------------------------------------------------------
  // Cleanup
  // -------------------------------------------------------------------------
  destroy() {
    this.glCanvas.removeEventListener('webglcontextlost', this._onContextLost, false);
    this.glCanvas.removeEventListener('webglcontextrestored', this._onContextRestored, false);
    const gl = this.gl;
    const R = this.glRes;
    if (gl && R) {
      try {
        if (R.program) gl.deleteProgram(R.program);
        if (R.vao) gl.deleteVertexArray(R.vao);
        if (R.vbo) gl.deleteBuffer(R.vbo);
        if (R.maskTex) gl.deleteTexture(R.maskTex);
      } catch {
        /* context may already be lost */
      }
    }
    this.glRes = null;
    this.glReady = false;
    this.particles = [];
    this.maskCanvas = null;
    this.maskCtx = null;
    this.fallbackCtx = null;
    this.hooks = {};
  }
}

export default PixelToggleEngine;