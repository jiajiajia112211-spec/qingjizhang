import { NavLink } from 'react-router-dom';
import { ChartPie, House, Plus, ReceiptText, Settings } from 'lucide-react';
import { useUIStore } from '../../store/useUIStore';

const TABS = [
  { to: '/', icon: House, label: '首页' },
  { to: '/transactions', icon: ReceiptText, label: '明细' },
  null, // 中间为悬浮 "+" 记账按钮
  { to: '/stats', icon: ChartPie, label: '统计' },
  { to: '/settings', icon: Settings, label: '设置' },
] as const;

function haptic() {
  try {
    if ('vibrate' in navigator) navigator.vibrate(8);
  } catch {
    /* 忽略 */
  }
}

/**
 * 底部 Tab Bar：52px 内容 + 底部安全区，毛玻璃背景，中央渐变 "+"。
 * 仅在四个 Tab 页面渲染（由 App 控制）。
 */
export function TabBar() {
  const openAdd = useUIStore((s) => s.openAdd);

  return (
    <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2">
      {/* 中央 "+" 悬浮按钮：按压反馈走 CSS transform（合成器） */}
      <button
        aria-label="记一笔"
        className="absolute -top-[19px] left-1/2 z-10 flex h-[56px] w-[56px] -translate-x-1/2 items-center justify-center rounded-full border-[5px] border-ios-bg bg-gradient-to-br from-[#38A2FF] via-[#0A84FF] to-[#0057D9] text-white shadow-float transition-transform duration-150 ease-out active:scale-90 dark:border-ios-darkbg"
        onClick={() => {
          haptic();
          openAdd();
        }}
      >
        <Plus className="h-7 w-7" strokeWidth={2.5} />
      </button>

      <div className="border-t-[0.5px] border-ios-separator bg-white/85 backdrop-blur-2xl dark:border-ios-darkseparator dark:bg-[#1C1C1E]/85">
        {/* 安全区 padding 加在 52px 内容之外：独立模式（添加到主屏幕）下
            Home 指示条占据底部安全区，若 padding 挤占内部空间，图标与文字会被裁切 */}
        <div className="pb-safe">
          <div className="flex h-[52px] items-stretch">
            {TABS.map((tab, i) =>
              tab === null ? (
                <div key={i} className="flex-1" />
              ) : (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  onClick={haptic}
                  className={({ isActive }) =>
                    `no-select flex flex-1 flex-col items-center justify-center gap-[2px] transition-opacity active:opacity-50 ${
                      isActive ? 'text-ios-blue' : 'text-ios-secondary dark:text-[#98989F]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={`flex h-[27px] w-[46px] items-center justify-center rounded-full transition-colors ${
                          isActive ? 'bg-ios-blue/[0.11] dark:bg-ios-blue/[0.18]' : ''
                        }`}
                      >
                        <tab.icon
                          className="h-[21px] w-[21px]"
                          strokeWidth={isActive ? 2.3 : 1.9}
                        />
                      </span>
                      <span
                        className={`text-[10px] leading-[12px] ${
                          isActive ? 'font-semibold' : 'font-medium'
                        }`}
                      >
                        {tab.label}
                      </span>
                    </>
                  )}
                </NavLink>
              ),
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
