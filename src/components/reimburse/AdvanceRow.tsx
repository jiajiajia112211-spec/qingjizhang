import { ArrowDownLeft, Check } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { CategoryIcon } from '../../constants/icons';
import { useLongPress } from '../../hooks/useLongPress';
import { formatMoney } from '../../utils/format';
import type { Transaction } from '../../types';

interface AdvanceRowProps {
  tx: Transaction;
  mode: 'pending' | 'reimbursed';
  selectionMode?: boolean;
  selected?: boolean;
  onToggle?: () => void;
  onClick?: () => void;
  onLongPress?: () => void;
  /** 待报销行的快捷「到账」按钮 */
  onSettle?: () => void;
}

const shortDate = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

/**
 * 报销页单条记录：待报销显示支付账户与「到账」快捷按钮；
 * 已到账显示到账日期、到账账户与「已到账」绿色标记。
 */
export function AdvanceRow({
  tx,
  mode,
  selectionMode,
  selected,
  onToggle,
  onClick,
  onLongPress,
  onSettle,
}: AdvanceRowProps) {
  const currency = useStore((s) => s.settings.currency);
  const category = useStore((s) =>
    tx.categoryId ? s.categories.find((c) => c.id === tx.categoryId) : undefined,
  );
  const accounts = useStore((s) => s.accounts);
  const payAcc = accounts.find((a) => a.id === tx.accountId);
  const receiveAcc = tx.advance?.receiveAccountId
    ? accounts.find((a) => a.id === tx.advance?.receiveAccountId)
    : undefined;

  const longPress = useLongPress(() => onLongPress?.());

  const subtitleParts =
    mode === 'reimbursed'
      ? [
          tx.note,
          `${payAcc?.name ?? '未知账户'} 垫付`,
          tx.date ? shortDate(tx.date) : '',
        ].filter(Boolean)
      : [tx.note, payAcc?.name ?? '未知账户'].filter(Boolean);

  return (
    <div
      className="no-select flex min-h-[64px] items-center gap-3 px-3 py-2 transition-colors active:bg-black/[0.025] dark:active:bg-white/[0.04]"
      role={selectionMode ? 'checkbox' : 'button'}
      aria-checked={selectionMode ? !!selected : undefined}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (longPress.wasLongPress()) return;
        selectionMode ? onToggle?.() : onClick?.();
      }}
      onContextMenu={(e) => e.preventDefault()}
      {...(selectionMode ? {} : { onPointerDown: longPress.onPointerDown })}
      onClick={() => {
        if (longPress.wasLongPress()) return;
        selectionMode ? onToggle?.() : onClick?.();
      }}
    >
      {selectionMode && (
        <span
          className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-all ${
            selected
              ? 'scale-105 border-ios-blue bg-ios-blue'
              : 'border-ios-separator dark:border-white/25'
          }`}
        >
          {selected && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
        </span>
      )}

      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
        style={{ backgroundColor: category?.color ?? '#8E8E93' }}
      >
        <CategoryIcon
          name={category?.icon ?? 'other'}
          className="h-[18px] w-[18px] text-white"
          strokeWidth={2.2}
        />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-[16px] font-medium text-ios-label dark:text-white">
          {category?.name ?? '未知分类'}
        </span>
        {subtitleParts.length > 0 && (
          <span className="mt-0.5 block truncate text-[12px] text-ios-secondary">
            {subtitleParts.join(' · ')}
          </span>
        )}
      </span>

      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-[16px] font-semibold tabular-nums text-ios-label dark:text-white">
          {formatMoney(tx.amount, currency)}
        </span>
        {mode === 'reimbursed' ? (
          <span className="flex items-center gap-1 text-[11px] font-medium text-ios-green">
            <ArrowDownLeft className="h-3 w-3" strokeWidth={2.4} />
            已到账{tx.advance?.receivedAt ? ` ${shortDate(tx.advance.receivedAt)}` : ''}
          </span>
        ) : selectionMode ? (
          <span className="text-[11px] font-medium text-ios-orange">待报销</span>
        ) : (
          <button
            className="rounded-full bg-ios-blue px-3 py-1 text-[12px] font-semibold text-white shadow-[0_4px_10px_-5px_rgba(0,100,230,0.85)] transition active:scale-95 active:opacity-75"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onSettle?.();
            }}
          >
            确认到账
          </button>
        )}
        {mode === 'reimbursed' && receiveAcc && (
          <span className="text-[10px] text-ios-tertiary">{receiveAcc.name}</span>
        )}
      </span>
    </div>
  );
}