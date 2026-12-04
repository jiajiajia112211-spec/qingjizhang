import { useEffect, useState } from 'react';
import { Sheet } from '../ui/Sheet';
import { Numpad } from './Numpad';
import { useStore } from '../../store/useStore';
import { evalExpr, formatExpression, formatMoney } from '../../utils/format';

interface AmountSheetProps {
  open: boolean;
  title: string;
  /** 初始表达式（如已设预算金额） */
  initial?: string;
  /** 展示「清除」按钮（用于取消分类预算） */
  allowClear?: boolean;
  onClose: () => void;
  onConfirm: (value: number) => void;
}

/** 通用金额编辑弹窗（预算设置等场景），复用数字键盘 */
export function AmountSheet({
  open,
  title,
  initial = '',
  allowClear,
  onClose,
  onConfirm,
}: AmountSheetProps) {
  const currency = useStore((s) => s.settings.currency);
  const [expr, setExpr] = useState(initial);

  useEffect(() => {
    if (open) setExpr(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const amount = evalExpr(expr);
  const canSave = amount > 0 && amount <= 99999999;

  return (
    <Sheet open={open} onClose={onClose}>
      <div>
        <div className="relative flex items-center justify-center px-4 pb-1">
          <h3 className="text-[17px] font-semibold text-ios-label dark:text-white">{title}</h3>
          {allowClear && (
            <button
              className="absolute right-4 rounded-full bg-ios-red/10 px-2.5 py-1 text-[11px] font-medium text-ios-red active:opacity-60"
              onClick={() => {
                onConfirm(0);
                onClose();
              }}
            >
              清除
            </button>
          )}
        </div>

        <div className="px-5 pb-1 pt-3">
          <p className="text-[11px] text-ios-secondary">金额</p>
          <div className="mt-1 flex items-baseline justify-end gap-1.5">
            <span className="text-[17px] font-semibold text-ios-tertiary">{currency}</span>
            <span className="text-[34px] font-bold leading-none tracking-[-0.03em] tabular-nums text-ios-label dark:text-white">
              {formatExpression(expr) || '0'}
            </span>
          </div>
          <div className="mt-0.5 h-4 text-right text-[12px] text-ios-secondary">
            {(expr.includes('+') || expr.includes('-')) && `= ${formatMoney(amount, currency)}`}
          </div>
        </div>

        <Numpad
          expr={expr}
          onChange={setExpr}
          onSave={() => {
            onConfirm(amount);
            onClose();
          }}
          saveDisabled={!canSave}
        />
      </div>
    </Sheet>
  );
}
