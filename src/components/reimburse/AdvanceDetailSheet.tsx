import { CircleCheckBig, Undo2, X } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { useStore } from '../../store/useStore';
import { CategoryIcon } from '../../constants/icons';
import { formatMoney } from '../../utils/format';
import type { Transaction } from '../../types';

interface AdvanceDetailSheetProps {
  tx: Transaction | null;
  onClose: () => void;
  onUndo: (id: string) => void;
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b-[0.5px] border-ios-separator px-4 py-3 last:border-0 dark:border-white/10">
      <span className="shrink-0 text-[14px] text-ios-secondary">{label}</span>
      <span className="min-w-0 truncate text-right text-[15px] text-ios-label dark:text-white">
        {value || '—'}
      </span>
    </div>
  );
}

/** 已到账垫付的详情弹窗（只读）：展示垫付与到账信息，可撤销到账 */
export function AdvanceDetailSheet({ tx, onClose, onUndo }: AdvanceDetailSheetProps) {
  const currency = useStore((s) => s.settings.currency);
  const categories = useStore((s) => s.categories);
  const accounts = useStore((s) => s.accounts);

  const category = tx?.categoryId
    ? categories.find((c) => c.id === tx.categoryId)
    : undefined;
  const payAcc = accounts.find((a) => a.id === tx?.accountId);
  const receiveAcc = accounts.find((a) => a.id === tx?.advance?.receiveAccountId);

  return (
    <Sheet open={tx !== null} onClose={onClose}>
      {tx && (
        <div className="px-4 pb-[calc(16px+var(--safe-bottom))]">
          <div className="relative flex items-center justify-center pb-2">
            <h3 className="text-[17px] font-semibold text-ios-label dark:text-white">报销详情</h3>
            <button
              className="absolute right-0 flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.06] text-ios-secondary active:opacity-60 dark:bg-white/[0.12]"
              onClick={onClose}
              aria-label="关闭"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 金额与状态 */}
          <div className="flex flex-col items-center rounded-card bg-ios-bg px-4 py-4 dark:bg-ios-darkcard2">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-full"
              style={{ backgroundColor: category?.color ?? '#8E8E93' }}
            >
              <CategoryIcon
                name={category?.icon ?? 'other'}
                className="h-5 w-5 text-white"
                strokeWidth={2.2}
              />
            </span>
            <span className="mt-2 text-[13px] text-ios-secondary">
              {category?.name ?? '未知分类'}
            </span>
            <span className="mt-1 text-[30px] font-bold leading-none tracking-[-0.03em] tabular-nums text-ios-label dark:text-white">
              {formatMoney(tx.amount, currency)}
            </span>
            <span className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-ios-green/10 px-2.5 py-1 text-[11px] font-semibold text-ios-green dark:bg-ios-green/20">
              <CircleCheckBig className="h-3.5 w-3.5" strokeWidth={2.4} />
              已报销到账
            </span>
          </div>

          <div className="mt-3 overflow-hidden rounded-card bg-ios-bg dark:bg-ios-darkcard2">
            <DetailRow label="垫付日期" value={tx.date} />
            <DetailRow label="支付账户" value={payAcc?.name ?? '未知账户'} />
            <DetailRow
              label="到账日期"
              value={tx.advance?.receivedAt ?? '—'}
            />
            <DetailRow label="到账账户" value={receiveAcc?.name ?? '未知账户'} />
            <DetailRow label="备注" value={tx.note} />
            {tx.tags.length > 0 && (
              <DetailRow label="标签" value={tx.tags.map((t) => `#${t}`).join(' ')} />
            )}
          </div>

          <p className="mt-2.5 px-1 text-[12px] leading-5 text-ios-secondary">
            已到账的垫付金额、账户与日期不可修改。如需调整或删除，请先撤销到账，记录会回到待报销。
          </p>

          <button
            className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-btn bg-ios-orange/10 text-[15px] font-semibold text-ios-orange transition active:scale-[0.99] active:opacity-70 dark:bg-ios-orange/15"
            onClick={() => onUndo(tx.id)}
          >
            <Undo2 className="h-4 w-4" />
            撤销到账
          </button>
        </div>
      )}
    </Sheet>
  );
}