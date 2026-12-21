# 轻记账 · Qing Ledger

<p align="center">
  <img src="public/favicon.svg" width="72" alt="轻记账图标" />
</p>

一款简洁优雅的 **iOS 风格移动端记账 PWA**。纯前端实现、零后端、零付费 API，数据完全保存在本机浏览器（localStorage），支持 **离线使用** 与 **添加到 iOS / Android 主屏幕**，体验接近原生 App。可一键部署到 GitHub Pages。

| 报销 · 待报销 | 首页（玻璃底栏） | 明细 | 设置 | 统计（二级页） |
| --- | --- | --- | --- | --- |
| ![报销待报销](docs/preview-iphone16pro/03-reimburse-pending.png) | ![首页](docs/preview-iphone16pro/01-home.png) | ![明细](docs/preview-iphone16pro/12-transactions.png) | ![设置](docs/preview-iphone16pro/08-settings-top.png) | ![统计](docs/preview-iphone16pro/13-stats.png) |

> 当前版本 **v1.2.0**（「报销」Tab：公司垫付 + 报销到账；底部导航桌面端为上游 MIT `GlassTabs` / `GlassLens` 液态玻璃，手机端为不加载 WebGL 的纯 CSS 轻量滑动药丸模式）。功能说明见 [`报销垫付功能说明-v1.2.md`](报销垫付功能说明-v1.2.md)，iPhone 16 Pro 实机比例截图见 [`docs/preview-iphone16pro/`](docs/preview-iphone16pro/)，v1.2 全部截图见 [`docs/preview-v1.2/`](docs/preview-v1.2/)，v1.1 UI 改版截图见 [`docs/preview/`](docs/preview/)，v1.1 改动说明见 [`UI优化说明-v1.1.md`](UI优化说明-v1.1.md)。

## ✨ 功能

### 首页
- 右上角「统计 >」胶囊进入统计二级页（统计不再占底部 Tab）
- 品牌渐变月度概览卡：收入 / 支出 / 结余 / 总资产一屏掌握（个人口径，不含公司垫付与报销到账）
- 5 宫格快捷记账（餐饮 / 交通 / 购物 / 娱乐 / 转账），点按直接带入分类
- 待报销入口条：有未报销的公司垫付时显示笔数与合计，点按直达「报销」页
- 预算卡：百分比 + 进度条 + 剩余 / 超支 + 剩余天数
- 账户横滑卡片（各账户实时余额 + 总资产）
- 最近交易列表，点按编辑、左滑删除（可撤销），底部悬浮 **「+」** 快速记一笔（仅显示个人收支）

### 报销（v1.2 新增）
- 底部 Tab 单开一栏「报销」：蓝色渐变待报销主卡（待报销合计、本月垫付、累计已到账）
- 预置 3 个出差分类：**出差打车 / 出差住宿 / 出差高铁**；报销页汇总卡下方提供全宽 **「记一笔垫付」** 主按钮与三个分类快捷入口，点按直接带入「支出 + 公司垫付 + 对应分类」
- 两种状态：**待报销 → 已到账**，不做报销单分组与部分到账
- 标记到账：单笔快捷「到账」或长按进入多选批量到账；到账弹窗选择到账账户（默认银行卡）、到账日期（今天 / 昨天 / 自定义）
- 到账后合计金额加回到所选账户余额，不计入个人收入；**待报销 / 已到账**分段视图切换
- 撤销到账：Toast 一键撤销、已到账详情里「撤销到账」（二次确认）、多选批量撤销；记录回到待报销并扣回账户余额
- 已到账记录只读，金额 / 账户 / 日期不可直接修改，需先撤销到账；待报销记录可左滑编辑 / 删除，关闭「公司垫付」开关即转为个人支出
- 公司垫付（待报销 + 已到账）不计入首页本月收支、明细、统计、预算；账户余额仍如实反映垫付扣款与到账回款

### 记一笔
- **支出 / 收入 / 转账** 三种模式（分段控件切换）
- 支出模式新增 **「公司垫付」开关**（不计入个人收支；切换为收入 / 转账自动关闭；连续记账沿用当前开关与分类）
- iOS 计算器风格数字键盘：支持 **加减运算、小数点、删除**，桌面端可直接用实体键盘输入
- 分类九宫格：餐饮、交通、出差打车、出差住宿、出差高铁、购物、居住、娱乐、医疗、教育、通讯 / 工资、奖金、投资、兼职等
- **账户选择**：所有收支都可指定账户（不再固定第一个账户），转账支持转出 / 转入
- 日期快捷「今天 / 昨天 / 自定义」、备注、标签
- 保存后自动更新账户余额与统计，触发预算超支时弹出 **橙色预警 Toast**，可「再记一笔」连续记账（公司垫付不触发预算预警）

### 明细
- 仅展示个人收支（公司垫付与报销到账单独在「报销」页管理）
- 按日分组，组头显示当日收支小计，日期头滚动吸顶
- 三列收支汇总（收入 / 支出 / 结余）
- 关键词搜索（备注 / 标签 / 分类 / 账户）
- 多维筛选：类型、分类（多选）、账户（多选）、金额范围、日期区间，已选条件以 chips 展示并可单个移除
- **左滑编辑 / 删除**，删除后 Toast **一键撤销**
- **长按进入多选模式**，支持全选与批量删除（带确认弹窗），底部固定删除条

### 统计
- 入口：首页右上角「统计 >」胶囊（二级页，左上角返回首页；底部导航不再保留统计 Tab）
- 月份切换（点按月份可回到本月）
- 月度收支趋势（近 6 / 12 个月面积图切换）
- 支出 / 收入分类占比环形图（中心显示合计），分类排行可点按跳转对应明细
- 月度对比：收入 / 支出增减 + Top 5 分类环比
- 统计口径：公司垫付金额（含已报销到账）不计入收入、支出与预算，页底有口径说明

### 预算
- 月度总预算：环形进度、剩余可用、日均可用
- 分类预算：进度条、接近超支橙色预警、超支红色提示
- 数字键盘快速设置 / 调整 / 清除预算

### 账户
- 账户列表与实时余额、净资产合计
- 新增 / 编辑 / 删除账户（删除会级联删除相关交易，需确认；至少保留一个账户；若被删除账户是某笔已到账垫付的「到账账户」，该笔垫付自动回到待报销）

### 设置
- 底部第四个 Tab（`首页 / 明细 / 报销 / 设置`），与首页同层级：保留底部导航、无返回按钮，大标题与安全区适配
- **外观**：像素日夜开关（`PixelToggle`）铺满卡片内宽，顶部显示当前「日间 / 夜间」并随主题实时变化；支持轻点、键盘 Space / Enter、横向拖动与触屏，切换时像素散开重组、光带绕行玻璃外沿，带轻响（真实点击才发声）
- **跟随系统**：独立分组开关。开启后随 iOS 系统浅色 / 深色自动联动；关闭时落在当前生效的浅色或深色，避免画面跳变；手动操作像素开关会写入显式主题并自动关闭跟随系统
- **通用**：货币单位（¥ $ € £ ￥）
- **记账工具**：垫付与报销（显示待报销 / 已到账笔数）、账户管理（显示账户数）、预算设置（显示设置状态）
- **数据与备份**：交易 / 账户 / 垫付统计条 + 导出 JSON 备份（v2，包含 `advance` 垫付信息）+ 导出 CSV 明细（12 列，带 BOM，Excel 中文不乱码）+ 导入 JSON 备份（整体覆盖，需确认；兼容 v1.1 旧备份并自动补齐 3 个出差分类、规范化垫付字段）
- **危险操作**：清空全部数据独立分组（不与导出 / 导入混排，二次确认）
- **关于**：关于轻记账（v1.2.0）+ 本机存储提示

### 像素日夜开关（PixelToggle）
- 从零实现的独立组件，四个核心文件：`PixelToggle.tsx`（React 入口）、`PixelToggleEngine.js`（框架无关交互与渲染核心）、`motion-runtime.ts`（实例生命周期）、`PixelToggleEngine.d.ts`（类型声明），位于 `src/components/ui/PixelToggle/`
- 夜 / 日为暖白像素月亮与深灰像素太阳，131 个粒子在切换时四散重组；WebGL2 绘制磨砂玻璃轨道、折射与光晕，WebGL2 不可用或上下文丢失时自动切到 Canvas 2D 回退
- 设置页使用 `height={480}` 适配卡片宽度（约 350×233px，保持 4:3 等比缩放）；默认 `height={540}`（720×540 场景）
- 完整组件交付包（四文件 + 六框架入口 React / Vue / Svelte / Solid / Preact / Vanilla + 安装运行说明）见 [`docs/pixel-toggle/`](docs/pixel-toggle/README.md)

### PWA
- `vite-plugin-pwa` 预缓存全部静态资源，**离线可完整使用**
- 自动 Service Worker 更新
- Manifest：应用名、主题色 #007AFF、图标（192 / 512 / maskable）
- `apple-touch-icon`、`viewport-fit=cover`、全屏 Canvas 点阵启动图 + 24 张 iOS 启动图
- **iPhone 16 Pro 安全区适配**（402×874，灵动岛 62px / Home Indicator 34px）：统一使用 `--safe-top` / `--safe-bottom` 变量，顶栏与大标题避开灵动岛，底部悬浮导航、多选操作条、数字键盘和全部弹窗按钮避开 Home Indicator
- iOS「添加到主屏幕」后全屏独立运行

## 🛠 技术栈

React 19 · TypeScript · Vite · Tailwind CSS 3 · Zustand（persist 持久化）· React Router（HashRouter）· Recharts · Framer Motion · date-fns · lucide-react · vite-plugin-pwa · Liquid Glass（`@ui-sdk/core@0.1.0-beta.13` / `@ui-sdk/react@0.1.0-beta.13` + 上游 MIT `bilalgursen/liquid-glass`：`GlassButton` / `GlassLens` / `GlassTabs`）

## 🚀 本地运行

```bash
npm install
npm run dev        # 开发：http://localhost:5173
npm run build      # 类型检查 + 生产构建（输出 dist/）
npm run preview    # 本地预览生产构建：http://localhost:4173
npm run icons      # 重新生成 PWA 图标（仅修改 icons 时需要）
```

> 要求 Node.js ≥ 18。项目无任何环境变量与后端依赖。

## 📦 部署到 GitHub Pages

项目已内置 GitHub Actions 自动部署（`.github/workflows/deploy.yml`），构建使用相对路径 `base: './'` + HashRouter，**无需修改任何配置**，放在仓库子路径也不会 404：

1. 在 GitHub 新建仓库，例如 `qing-ledger`
2. 推送代码：

```bash
cd qing-ledger
git init
git add .
git commit -m "feat: 轻记账 v1.2.0（新增报销 / 公司垫付）"
git branch -M main
git remote add origin https://github.com/<你的用户名>/qing-ledger.git
git push -u origin main
```

3. 仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**
4. 等待 Actions 运行完成，访问 `https://<你的用户名>.github.io/qing-ledger/`
5. 手机浏览器打开 → 分享 → **添加到主屏幕**，即可像原生 App 一样使用

> 每次推送 `main` 分支都会自动重新构建部署；也可在 Actions 页面手动触发（workflow_dispatch）。

## 📁 目录结构

```
qing-ledger/
├── .github/workflows/deploy.yml   # GitHub Pages 自动部署
├── scripts/generate-icons.mjs     # PWA 图标生成脚本（pngjs 程序化绘制）
├── public/
│   ├── favicon.svg
│   └── icons/                     # 生成的 PWA 图标（192/512/maskable/apple-touch）
├── src/
│   ├── main.tsx                   # 入口：HashRouter + SW 注册
│   ├── App.tsx                    # 路由、页面切换动画、全局面板
│   ├── index.css                  # Tailwind 与全局样式、安全区工具类
│   ├── types/index.ts             # 全局数据模型
│   ├── constants/
│   │   ├── categories.ts          # 预置分类 / 账户 / 货币
│   │   └── icons.tsx              # 图标 key -> lucide 组件映射
│   ├── utils/
│   │   ├── format.ts              # 金额格式化 + 数字键盘表达式求值
│   │   ├── balance.ts             # 账户余额实时推导（含报销到账回款）
│   │   ├── advance.ts             # 垫付识别 / 规范化 / 汇总 / 分组
│   │   ├── tx.ts                  # 分组 / 月度统计 / 筛选（排除垫付）
│   │   ├── budget.ts              # 预算状态与超支预警（排除垫付）
│   │   ├── backup.ts              # JSON v2 / CSV 12 列导入导出
│   │   └── id.ts                  # 短 ID 生成
│   ├── store/
│   │   ├── useStore.ts            # 核心数据（persist 到 localStorage）
│   │   └── useUIStore.ts          # 会话级 UI 状态（弹窗 / Toast）
│   ├── hooks/                     # useTheme / useIsDark / useLongPress / useCoarsePointer（桌面 / 手机导航模式判断）
│   ├── components/
│   │   ├── layout/                # Page（毛玻璃导航 + 大标题）、TabBar（首页/明细/＋/报销/设置：桌面 GlassLens 液态透镜，手机 CSS 轻量滑动药丸）
│   │   ├── liquid-glass/          # 上游 MIT bilalgursen/liquid-glass：glass-button / glass-lens / glass-tabs /
│   │   │                          # glass-layer / engine / dom-snapshot / index / LICENSE（registry 原样文件）
│   │   ├── ui/                    # Sheet（Portal 到 body）/ Toast / Confirm / Segmented /
│   │   │                          # SwipeableRow / ProgressRing / ProgressBar / EmptyState / Switch
│   │   │                          # PixelToggle/（PixelToggle.tsx · PixelToggleEngine.js · motion-runtime.ts · PixelToggleEngine.d.ts）
│   │   ├── tx/                    # AddTransactionSheet / Numpad / CategoryGrid /
│   │   │                          # TransactionRow / TransactionList / FilterSheet /
│   │   │                          # AccountSelectSheet / AmountSheet
│   │   └── reimburse/             # AdvanceRow / SettleSheet / AdvanceDetailSheet
│   └── pages/                     # Home / Transactions / Reimburse / Stats / Budget / Accounts / Settings / About
├── index.html                     # PWA meta、safe-area、主题色
├── vite.config.ts                 # base './' + vite-plugin-pwa
├── tailwind.config.ts             # iOS 设计系统色板 / 圆角
└── package.json
```

## 🎨 设计规范

- 字体：`-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", Inter, sans-serif`
- 主色 `#007AFF` · 成功 `#34C759` · 危险 `#FF3B30` · 警告 `#FF9500`
- 浅色：背景 `#F2F2F7` / 卡片 `#FFFFFF`；深色：背景 `#000000` / 卡片 `#1C1C1E`
- 分割线 `rgba(60,60,67,0.29)`（深色 `rgba(84,84,88,0.65)`）
- 圆角：卡片 18px · 按钮 12px · 弹窗 24px；阴影分 card / float / hero 三档
- 导航栏 44px 毛玻璃 + 32px 大标题随滚动收缩；底部悬浮导航为 52px 高液态玻璃胶囊轨道（左右留边 12px，底边距 = 8px + Home Indicator 安全区，整体 5 列栅格：首页 / 明细 / 居中「+」/ 报销 / 设置）
- 底部导航双模式（按 `(hover: none), (pointer: coarse)` 自动切换）：
  - **桌面端（精细指针）**：上游 `bilalgursen/liquid-glass` 的 `GlassTabs`（MIT）视觉 + `GlassLens`（WebGL2）液态透镜——浅色轨道 `rgba(0,0,0,0.055)` + 白色选中药丸，深色轨道 `rgba(255,255,255,0.09)` + `#404040` 选中药丸，轨道 40px 毛玻璃；居中「+」为上游 `GlassButton`（tinted 蓝玻璃，支持悬停膨胀 / 按压生长 / 拖拽回弹，WebGL2 不可用时回退纯色圆按钮）
  - **手机端（触屏轻量模式）**：不挂载 `GlassLens` / `GlassButton`，不加载液态玻璃引擎 chunk，底栏零 `backdrop-filter`；轨道为 `#ebebef`（深色 `#1e1e20`）不透明浅灰胶囊 + 细微上下高光渐变，选中块为 `transform: translate3d()` 滑动的白色 / 深灰渐变小药丸（280ms ease，纯合成器线程），中央「+」为纯 CSS 蓝玻璃球；四 Tab 仍是 `首页 / 明细 / 报销 / 设置`，图标、字号、5 列栅格、选中 / 未选文字色与桌面一致
  - 两种模式都由真实 `<a role="tab" aria-selected>` + roving `tabIndex` 承载路由、键盘方向键 / Home / End 与 `aria-selected`；未选文字 `#737373` / 深色 `#a3a3a3`，选中文字 `#171717` / 深色 `#ffffff`
- 最大宽度 430px，桌面端居中模拟手机预览
- Spring 动画、按钮按压缩放、触控区域 ≥ 44px、支持 `prefers-reduced-motion`
- **移动端流畅度策略**：手机轻量导航零 WebGL、零 `backdrop-filter`；滚动后的顶栏与粘性日期头改为纯色不透明背景；关闭整页 `route-fade` / `content-rise` 动画，切 Tab 不再整页大图层重绘；Recharts 图表在触屏端直接渲染最终图形，不做 500ms 路径补间；液态玻璃引擎只在桌面端预取，手机端延后到启动界面淡出后再预取其余页面

## 💡 实现说明

- **余额不落库**：账户余额由 `初始余额 + 全部流水` 实时推导（`utils/balance.ts`），增删改交易永不失同步；报销到账的垫付在流水处理完成后把金额加回到 `receiveAccountId` 账户
- **垫付模型**：垫付 = 支出交易上的可选 `advance` 字段（`{ status: 'pending' | 'reimbursed', receivedAt?, receiveAccountId?, batchId? }`），普通个人支出不带该字段；待报销 → 已到账，不设中间状态，不做部分到账
- **弹窗不依赖 AnimatePresence**：底部弹窗 / 确认框 / Toast 采用「延迟卸载」确定性方案，避免退场动画不解析导致透明遮罩挡住页面；Sheet 通过 Portal 挂到 body，避免被导航栏层级遮挡
- **液态玻璃底部导航（上游实现）**：旧自定义 `src/components/ui/GlassTabs.tsx` 已移除；`src/components/liquid-glass/` 保留上游 MIT 文件与 `LICENSE`，其中 `glass-lens.tsx`（WebGL2 液态透镜）、`glass-tabs.tsx`（官方 `GlassTabs` 分段控件）按 `liquidglass.onemorethink.dev/r/tabs.json` 最新 registry 原样复制，`index.ts` 导出 `GlassButton` / `GlassLens` / `GlassTabs`；本地使用自定义 `<a role="tab">` 标记以保留路由与居中「+」空格（官方 "Your own markup" 用法），轨道样式为 `index.css` 中的 `.nav-glass-track` / `.nav-glass-highlight` / `.nav-glass-tab`，`data-glass-moving` 期间隐藏静态高亮、由透镜接管。手机端 `TabBar` 改走 `.nav-speed-pill` / `.tab-plus-css` 纯 CSS 轻量模式，`useCoarsePointer` 判断主指针类型，桌面访问仍保留完整上游液态透镜
- **启动加载界面与首屏优化**：`index.html` 内联全屏双焦点呼吸点阵加载画面（Canvas 2D 按 DPR 绘制，3x 屏上限 2x，18px 步长 12px 圆点铺满整个视口，随屏幕宽高动态生成，焦点移动范围与影响半径随屏幕放大；标题居中浮在点阵上并带底色光晕，约 3 秒后淡出；深色模式同结构适配、`prefers-reduced-motion` 保留静态首帧、离屏暂停计时），先于 React 主包绘制，覆盖 iOS 主屏幕 App 启动到挂载之间的空白；`public/splash/` 提供 12 种 iPhone 尺寸的浅/深色全屏点阵 `apple-touch-startup-image` 启动图。首屏主包拆分出 `GlassButton`（WebGL 引擎）与二级页面 / 记一笔面板：桌面端在启动画面期间空闲预取；手机端跳过液态玻璃引擎，并把其余页面预取延后到启动界面淡出后（约 3.2s）再执行，避免首屏点阵动画被大 chunk 解析抢帧；Service Worker 延后到启动画面淡出后注册；首屏前先读取本地主题，避免深色模式闪白
- **居中「+」GlassButton**：上游 `components/liquid-glass/`（`glass-button.tsx`、`glass-lens.tsx`、`glass-tabs.tsx`、`glass-layer.tsx`、`engine.ts`、`dom-snapshot.ts`、`LICENSE`）由 registry 原样引入，通过 `@/components/liquid-glass` 导出 `GlassButton` / `GlassLens` / `GlassTabs`；需要 React 19（`GlassLayer` 使用 `<style href precedence>`）与 `@ui-sdk/core@0.1.0-beta.13` / `@ui-sdk/react@0.1.0-beta.13`。`material="tinted"` 取宿主 `bg-[#0066FF]` 绘制蓝玻璃，自绘高光/折射/按压弹簧与 `--glass-bend`，并自动接管拖拽回弹
- **移动端性能优化**：手机端 `TabBar` 不挂载 `GlassLens` / `GlassButton`（实测不请求 `glass-*` chunk），底栏 / 顶栏 / 粘性日期头 / 主卡装饰 / Toast / 确认弹窗全部移除 `backdrop-filter`；桌面端 `TabBar` 的 `<nav>` 标记 `data-glass-skip`，GlassLens 做环境反射快照时跳过整条底栏（含 GlassButton 的 WebGL 画布），减少切 Tab 首帧的 DOM 截图与纹理上传开销；`PixelToggle` 与启动点阵画布在 3x 屏上把 DPR 上限设为 2（片元着色 / Canvas 像素量约降 2.25 倍，像素风格无明显损失）；全屏预览外圈阴影在手机端关闭
- **导出 CSV 带 BOM**：Excel 直接打开中文不乱码
- **数字键盘表达式**：支持 `12.5+3-1` 形式，保存时求值，两位小数封顶
- **PixelToggle 渲染与生命周期**：`PixelToggleEngine.js` 用单个 WebGL2 不透明全屏着色器绘制背景椭圆渐变、轨道 / 玻璃圆角矩形 SDF、折射采样、磨砂与像素粒子，光带由独立物理状态机驱动（点击 900ms ease-out cubic 逆时针绕行、拖动即时跟随）；256×256 Alpha 遮罩承载月亮 / 太阳像素。Canvas 2D 回退在 WebGL2 不可用或 `webglcontextlost` 时接管并在恢复后切回。`motion-runtime.ts` 负责可访问性（`role="switch"` / `aria-checked` / 键盘 / 焦点环）、指针捕获与触摸、惰性 Web Audio、`ResizeObserver`、静止停 RAF、页面隐藏落位、多实例与卸载清理；React / Vue / Svelte / Solid / Preact / Vanilla 入口共享同一核心

## 📄 License

[MIT](LICENSE)
