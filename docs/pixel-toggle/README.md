# PixelToggle — 像素日夜开关

从零实现的「像素日夜开关」：夜间为暖白像素月亮 + 钴蓝边光，日间为深灰像素太阳 + 琥珀边光；切换时像素四散重组，光带沿玻璃外沿逆时针绕行。全部图形由内嵌 GLSL / Canvas 2D / CSS 绘制，**不加载任何远程图片、字体、视频或素材**。

本目录是可独立复制使用的完整交付包；同一份源码已集成在本项目「轻记账 V2」的设置页 → 外观（`src/components/ui/PixelToggle/`）。

## 文件清单

| 文件 | 作用 |
| --- | --- |
| `PixelToggle.tsx` | React 入口（组件名 `PixelToggle`）：挂载 / 更新 / 卸载，仅转发 props |
| `PixelToggleEngine.js` | 框架无关核心：状态机、指针 / 键盘 / 悬浮物理、弹簧、粒子与月亮 / 太阳格点、WebGL2 着色器、Canvas 2D 回退 |
| `motion-runtime.ts` | 实例生命周期：DOM 创建、共享样式注入与引用计数、ResizeObserver、RAF 启停、输入捕获、Web Audio、可见性与清理 |
| `PixelToggleEngine.d.ts` | 引擎类型声明 |
| `adapters/PixelToggleVanilla.js` | 原生 JS 入口（`createPixelToggle(container, options)`） |
| `adapters/PixelToggle.vue` | Vue 3 入口（`v-model:checked`、`@checkedChange`） |
| `adapters/PixelToggle.svelte` | Svelte 入口（`bind:checked`） |
| `adapters/PixelToggleSolid.tsx` | Solid 入口 |
| `adapters/PixelTogglePreact.tsx` | Preact 入口 |

> 六个框架入口（React / Vue / Svelte / Solid / Preact / Vanilla）共享同一份 `PixelToggleEngine.js` 与 `motion-runtime.ts`，没有 iframe、没有第二套实现。

## React 最小运行步骤

依赖只有 `react` 与 `react-dom`；构建工具推荐 Vite（支持直接解析同目录的 `.js` + `.d.ts` + `.ts`）。

```bash
npm create vite@latest pixel-toggle-demo -- --template react-ts
cd pixel-toggle-demo
npm install
```

1. 新建目录 `src/PixelToggle/`，把 `PixelToggle.tsx`、`PixelToggleEngine.js`、`motion-runtime.ts`、`PixelToggleEngine.d.ts` 四个文件原样放入。
2. 将 `src/App.tsx` 替换为：

```tsx
import { PixelToggle } from "./PixelToggle/PixelToggle";

export default function App() {
  return <PixelToggle />;
}
```

3. 启动与构建：

```bash
npm run dev      # 本地预览
npm run build    # 生产构建
```

若接收者的项目使用 TypeScript `moduleResolution: "node"` 且不解析同目录 `.js` 的 `.d.ts`，在 `tsconfig.json` 的 `compilerOptions` 中加上 `"allowJs": true` 或改用 `"moduleResolution": "bundler"` 即可；Vite 的运行时解析不受影响。

默认场景为 720×540，随容器宽度等比缩放（组件根宽 100%，`max-width: 720px`），可在任意宽度下使用。

## 六框架入口

把四个核心文件放在同一目录，`adapters/` 作为兄弟目录（入口里的 `../motion-runtime` 即指向它）。

| 框架 | 额外安装 | 用法示例 |
| --- | --- | --- |
| React | `npm install react react-dom` | `<PixelToggle checked={isDay} onCheckedChange={setIsDay} />` |
| Vue 3 | `npm install vue` | `<PixelToggle v-model:checked="isDay" @checked-change="setIsDay" />` |
| Svelte | `npm install -D svelte` | `<PixelToggle bind:checked={isDay} height={540} />` |
| Solid | `npm install solid-js` | `<PixelToggleSolid checked={isDay()} onCheckedChange={setIsDay} />` |
| Preact | `npm install preact` | `<PixelTogglePreact checked={isDay} onCheckedChange={setIsDay} />` |
| Vanilla | 无（需打包器处理 TS） | `const t = createPixelToggle(el, { checked: false });` |

Vanilla 示例：

```js
import { createPixelToggle } from "./adapters/PixelToggleVanilla.js";

const toggle = createPixelToggle(document.querySelector("#toggle"), {
  checked: false, // false = 夜间，true = 日间
  height: 540,
  sound: true,
  onCheckedChange: (isDay) => console.log("用户切换为", isDay ? "日间" : "夜间"),
});

// 程序化更新（不会触发 onCheckedChange）
toggle.setChecked(true);
// 运行中更新配置（保持状态）
toggle.update({ height: 480, sound: false });
// 卸载：移除 DOM、共享样式、RAF、输入监听、观察器、AudioContext
toggle.destroy();
```

## API

| 选项 | 默认 | 说明 |
| --- | --- | --- |
| `checked` | `false` | 日间状态：`true` = 日间（太阳 / 琥珀），`false` = 夜间（月亮 / 钴蓝） |
| `onCheckedChange(checked)` | — | **仅在用户导致变化时**触发（点击、拖动落位、Space/Enter、辅助技术 click）；props 或 `setChecked` 不触发 |
| `sound` | `true` | 真实点击时用三角波播放 100ms 轻响（日 1500→2300Hz，夜 900→480Hz；快速起落）；拖放、程序化更新不发声；不自动播放 |
| `reducedMotion` | 跟随系统 | 布尔值覆盖 `prefers-reduced-motion`；减少动态时点击立即落位，拖动仍跟手 |
| `height` | `540` | 逻辑场景高度，宽度固定 720 并随容器等比缩放；本项目设置页为适配卡片使用 `height={480}` |
| `ariaLabel` | `切换日间/夜间模式` | 原生 `role="switch"` 按钮的无障碍名称（场景内不显示文字） |

React / Preact 额外接受外层容器的 `className` 与 `style`；例如 `style={{ "--pt-radius": "22px" } as CSSProperties}` 可调整场景圆角。

命令式句柄（`mountPixelToggle` / `createPixelToggle` / `PixelToggleHandle`）：`isChecked()`、`setChecked(checked, { animate })`、`update(next)`、`refresh()`、`destroy()`；并暴露 `element` 与原生 `button` 引用。

## 交互与实现要点

- **输入**：原生 `<button type="button" role="switch" aria-checked>`，可见蓝色焦点轮廓；聚焦后 Space / Enter 切换。`touch-action: pan-y` 保留纵向滚动；指针按下即捕获，水平位移超过 3 逻辑像素才进入拖动；拖动结束吞掉后续合成 click；`pointercancel` / 丢失捕获回到当前已选状态且不回调。
- **指针物理**：位置 = 按下位置 + 位移 / 248，越界用 `0.05·|越界|^0.6` 橡皮筋；拖动中主题跟随 `logistic((位置−.5)/.07)`（`1−e^(−14dt)`），光带以 `1−e^(−18dt)` 跟随 `位置×.5`；松手近期甩动 >0.6 逻辑像素/毫秒按方向落位，否则取中点；位置弹簧 224 / 15.5（4 子步，dt≤33ms），主题 140ms 过渡；取消回已选状态；快速连点从当前颜色、相位、位置续跑。
- **点击 / 键盘**：主题 smoothstep 过渡，日 100ms、夜 70ms；按压收缩 5.5%（压下 30/s、松开 21/s，短点击至少 65%）；形变弹簧 420 / 24，拉伸 `min(.18, |速度|·.024)`，高度反向 0.45 倍；碰壁固定外边缘，宽度缩 `min(.16, 越界·1.12)`，高度补偿 0.42 倍，回程先松开压缩。
- **光带**：距滑块外沿约 8px、半宽 1.8px，中心角 `π/2 − 2π·相位`，左右各跨 0.92 弧度；夜 `#6f86ff` 加色，日 `#ffa82e` 染色；外晕 `0.43e^(−d/21)+0.33e^(−d/85)`，内晕 28/73px，2.8px 亮边。点击后延迟 10ms 以 ease-out cubic 运行 900ms，逆时针至少多走 0.1 圈，夜停 0、日停 0.5（可加整数圈）。
- **像素与粒子**：6.85px 格距；月亮 111 格（76 全亮 + 35 半透 0.15，含 `(7,−7)` 十字星），太阳 65 格；复用 131 个粒子（`max(111,65)+20`）。主题跨过 0.5 时重分配目标，多余粒子淡出；锚点均匀分布于 74×63px 椭圆；散布强度 `max(激扰, clamp(1−|2·theme−1|·1.6))`；目标叠 6×散布 的正弦/余弦扰动；粒子弹簧 340 / 27；悬停 160ms 内 49px 半径斥力 `2800·(1−(d/49)²)`；基础边长 `0.82×6.85`，速度/散布各至多缩 35%；透明度 9/s 淡入、12/s 淡出；激扰 7/s 衰减。
- **渲染**：WebGL2 单层不透明着色器完成背景（140%×155% 椭圆渐变，中心 92% −8%，夜 `#212123→#0d0d0e`，日 `#ececea→#cdcdcc`）、轨道、玻璃、折射与光晕；滑块与轨道用圆角矩形 SDF；以 256×256 Alpha 遮罩承载像素，采样坐标 `相对位置×0.945 − n×pow(1−clamp(d/31),2.6)×47`，RGB 轻微错位，四方向 4px 磨砂混合；固定约 2% 细粒，静止不刷新。像素预算约 120 万，DPR 过高时自动降低缓冲倍率。WebGL2 不可用或上下文丢失时自动切到 CSS 背景 + Canvas 2D 回退（轨道、玻璃、光带与像素），上下文恢复后自动回到 WebGL2。
- **生命周期**：静止后停止 RAF；`visibilitychange` 隐藏时停止并落位；减少动态（系统或选项）下点击立即落位、拖动跟手；支持同页多实例互不干扰；卸载时清理指针捕获、监听器、ResizeObserver、RAF、AudioContext、GL 资源、DOM 与引用计数样式。
- **SSR**：模块求值时不访问 DOM，组件仅在挂载后（`useEffect` / `onMounted` / `onMount`）访问 DOM。

## 验收对照

- 375 / 768 / 1440px：根节点宽度 100%（最大 720px），场景等比缩放，无横向溢出；按钮宽度 59.944%、触控高度随缩放变化（402px 手机设置卡片内约 210×110px）。
- 鼠标拖动越过中点 / 反向拖动 / 快速反向连点 / 键盘 Space 与 Enter / 触屏点按与横拖 / 拖动中途取消均通过脚本验证。
- `onCheckedChange` 只报告用户变化；减少动态下点击即时落位且无 RAF 残留；音频仅在真实点击后惰性创建；多实例回调互不影响；卸载后 DOM、样式、AudioContext、RAF 全部清理。
- WebGL2 上下文丢失自动切回退并恢复；强制禁用 WebGL2 时从首帧起使用 Canvas 2D 回退。

## 本项目集成说明

- `src/pages/SettingsPage.tsx`：
  - 「外观」卡片：像素日夜开关铺满卡片内宽（`height={480}`，约 350×233px），顶部显示「日间 / 夜间」与状态胶囊，底部提示可拖动或轻点。
  - 「跟随系统」独立分组：使用现有 iOS 风格 `Switch`。开启时写入 `settings.theme = 'system'`，系统外观变化时自动驱动 PixelToggle 的 `checked` 过渡；关闭时落到当前实际生效的浅色 / 深色，避免画面跳变；若先开启跟随系统、再手动拖动 / 点击像素开关，则写入 `light` / `dark` 并自动关闭跟随系统。
  - 旧的「浅色 / 深色 / 跟随系统」三态分段控件已移除；货币单位移到「通用」分组。
- 首页首屏已有余额卡、快捷记账、待报销、预算、账户与最近交易；226px 高的特色交互开关放在首页会挤占核心信息，因此置于设置页「外观」最上方。