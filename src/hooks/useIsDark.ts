import { useSyncExternalStore } from 'react';

function subscribeSystem(cb: () => void): () => void {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

function getSystemSnapshot(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** 系统深色偏好（不包含应用内手动设置） */
export function useSystemDark(): boolean {
  return useSyncExternalStore(subscribeSystem, getSystemSnapshot, () => false);
}

function subscribeDocument(cb: () => void): () => void {
  const observer = new MutationObserver(cb);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}

function getDocumentSnapshot(): boolean {
  return document.documentElement.classList.contains('dark');
}

/**
 * 应用实际生效的深色状态（浅色 / 深色 / 跟随系统 三者解析后的结果）。
 * 供 Recharts 等无法通过 CSS 变量取色的场景使用。
 */
export function useIsDark(): boolean {
  return useSyncExternalStore(subscribeDocument, getDocumentSnapshot, () => false);
}
