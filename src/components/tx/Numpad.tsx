import { Delete } from 'lucide-react';
import { pressKey } from '../../utils/format';

interface NumpadProps {
  expr: string;
  onChange: (next: string) => void;
  onSave: () => void;
  saveDisabled?: boolean;
  saveLabel?: string;
}

/** 轻触感反馈：Android 震动 8ms，iOS Safari 不支持时静默跳过 */
function haptic() {
  try {
    if ('vibrate' in navigator) navigator.vibrate(8);
  } catch {
    /* 忽略 */
  }
}

const KEYS: string[][] = [
  ['7', '8', '9', 'del'],
  ['4', '5', '6', '+'],
  ['1', '2', '3', '-'],
  ['.', '0', 'SAVE'],
];

/**
 * iOS 计算器风格数字键盘：支持加减、小数点、删除，右下角保存键。
 * 按压反馈只用 transform/opacity（合成器属性），不触发布局，保证连续输入不掉帧。
 */
export function Numpad({ expr, onChange, onSave, saveDisabled, saveLabel = '保存' }: NumpadProps) {
  const press = (key: string) => {
    haptic();
    if (key === 'SAVE') {
      if (!saveDisabled) onSave();
      return;
    }
    onChange(pressKey(expr, key === 'del' ? 'del' : key));
  };

  return (
    <div className="no-select grid grid-cols-4 gap-2 p-3 pb-[calc(12px+var(--safe-bottom))]">
      {KEYS.flat().map((key) => {
        if (key === 'SAVE') {
          return (
            <button
              key={key}
              className={`col-span-2 h-[52px] rounded-[14px] bg-gradient-to-br from-[#3898FF] to-[#0067E0] text-[17px] font-semibold text-white shadow-[0_6px_16px_-8px_rgba(0,100,230,0.8)] transition-[transform,opacity] duration-100 active:scale-[0.98] ${
                saveDisabled ? 'opacity-35 shadow-none' : ''
              }`}
              onClick={press.bind(null, key)}
            >
              {saveLabel}
            </button>
          );
        }

        const isOperator = key === '+' || key === '-';
        const label = key === 'del' ? '删除' : key === '+' ? '加' : key === '-' ? '减' : key;

        return (
          <button
            key={key}
            aria-label={label}
            className={`flex h-[52px] items-center justify-center rounded-[14px] text-[23px] font-medium transition-[transform,opacity] duration-100 active:scale-95 active:opacity-70 ${
              isOperator
                ? 'bg-ios-blue/[0.09] text-ios-blue dark:bg-ios-blue/[0.16]'
                : 'bg-black/[0.045] text-ios-label dark:bg-white/[0.08] dark:text-white'
            }`}
            onClick={press.bind(null, key)}
          >
            {key === 'del' ? <Delete className="h-[22px] w-[22px]" strokeWidth={1.8} /> : key}
          </button>
        );
      })}
    </div>
  );
}
