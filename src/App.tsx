import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { TabBar } from './components/layout/TabBar';
import { ToastHost } from './components/ui/Toast';
import { useTheme } from './hooks/useTheme';
import { HomePage } from './pages/HomePage';

// 首屏只保留首页；其余页面按路由懒加载，减小主包体积、缩短启动解析时间。
// 启动加载界面展示期间会空闲预取，进入应用后切换页面不再等待。
const TransactionsPage = lazy(() =>
  import('./pages/TransactionsPage').then((m) => ({ default: m.TransactionsPage })),
);
const ReimbursePage = lazy(() =>
  import('./pages/ReimbursePage').then((m) => ({ default: m.ReimbursePage })),
);
const StatsPage = lazy(() => import('./pages/StatsPage'));
const BudgetPage = lazy(() =>
  import('./pages/BudgetPage').then((m) => ({ default: m.BudgetPage })),
);
const AccountsPage = lazy(() =>
  import('./pages/AccountsPage').then((m) => ({ default: m.AccountsPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })),
);
const AddTransactionSheet = lazy(() =>
  import('./components/tx/AddTransactionSheet').then((m) => ({
    default: m.AddTransactionSheet,
  })),
);

const TAB_PATHS = ['/', '/transactions', '/reimburse', '/stats'];

type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

export default function App() {
  useTheme(); // 应用深色模式设置
  const location = useLocation();
  const isTabPage = TAB_PATHS.includes(location.pathname);

  // 通知内联启动界面：React 首屏已经挂载，可以淡出
  useEffect(() => {
    window.__APP_READY__ = true;
    window.dispatchEvent(new Event('app-ready'));
  }, []);

  // 启动界面停留的约 3 秒内空闲预取其余页面与记账面板，首屏主包更小、后续切换仍然秒开
  useEffect(() => {
    let idleId = 0;
    let timerId = 0;
    let cancelled = false;
    const prefetch = () => {
      if (cancelled) return;
      void import('./pages/TransactionsPage');
      void import('./pages/ReimbursePage');
      void import('./pages/StatsPage');
      void import('./pages/BudgetPage');
      void import('./pages/AccountsPage');
      void import('./pages/SettingsPage');
      void import('./pages/AboutPage');
      void import('./components/tx/AddTransactionSheet');
      // 居中「+」的 WebGL 液态玻璃引擎体积较大，拆出主包后在启动界面期间加载
      void import('@/components/liquid-glass');
    };
    const win = window as IdleWindow;
    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(prefetch, { timeout: 900 });
    } else {
      timerId = window.setTimeout(prefetch, 260);
    }
    return () => {
      cancelled = true;
      if (idleId && typeof win.cancelIdleCallback === 'function') win.cancelIdleCallback(idleId);
      if (timerId) window.clearTimeout(timerId);
    };
  }, []);

  return (
    // 桌面端 430px 居中模拟手机预览；移动端铺满。
    // key 变化触发路由级淡入，页面内部内容由 Page 的 content-rise 承载位移。
    <div className="relative mx-auto min-h-[100dvh] w-full max-w-[430px] overflow-x-clip bg-ios-bg text-ios-label shadow-[0_0_60px_rgba(0,0,0,0.10)] dark:bg-ios-darkbg dark:text-white">
      <div key={location.pathname} className="route-fade">
        <Suspense fallback={null}>
          <Routes location={location}>
            <Route path="/" element={<HomePage />} />
            <Route path="/transactions" element={<TransactionsPage />} />
            <Route path="/reimburse" element={<ReimbursePage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/budget" element={<BudgetPage />} />
            <Route path="/accounts" element={<AccountsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="*" element={<HomePage />} />
          </Routes>
        </Suspense>
      </div>

      {/* 仅 Tab 页显示底部导航 */}
      {isTabPage && <TabBar />}

      {/* 全局「记一笔」面板与 Toast */}
      <Suspense fallback={null}>
        <AddTransactionSheet />
      </Suspense>
      <ToastHost />
    </div>
  );
}