import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { registerSW } from 'virtual:pwa-register';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </React.StrictMode>,
);

// Service Worker 延后到启动加载界面淡出后再注册：避免新版本预缓存下载与启动动画 / 首屏渲染抢资源。
// 首次安装或更新时仍会自动注册并接管后续离线访问。
function registerServiceWorker() {
  try {
    registerSW({ immediate: true });
  } catch {
    /* 忽略注册失败，不影响应用使用 */
  }
}

let swStarted = false;
function scheduleServiceWorker() {
  if (swStarted) return;
  swStarted = true;
  window.clearTimeout(fallbackTimer);
  window.removeEventListener('boot-splash-done', scheduleServiceWorker);
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(registerServiceWorker, { timeout: 1500 });
  } else {
    window.setTimeout(registerServiceWorker, 200);
  }
}

const fallbackTimer = window.setTimeout(scheduleServiceWorker, 4200);
if (document.getElementById('boot-splash')) {
  if (window.__BOOT_SPLASH_DONE__) scheduleServiceWorker();
  else window.addEventListener('boot-splash-done', scheduleServiceWorker, { once: true });
} else {
  scheduleServiceWorker();
}