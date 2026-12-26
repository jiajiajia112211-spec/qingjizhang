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

// 首屏挂载后立即注册 Service Worker，不阻塞 React 首屏渲染；离线访问与自动更新保持不变。
try {
  registerSW({ immediate: true });
} catch {
  /* 忽略注册失败，不影响应用使用 */
}