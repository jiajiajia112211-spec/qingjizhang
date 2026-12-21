/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface Window {
  /** 内联启动界面使用：React 首屏已挂载 */
  __APP_READY__?: boolean;
  /** 内联启动界面已淡出并从 DOM 移除 */
  __BOOT_SPLASH_DONE__?: boolean;
}