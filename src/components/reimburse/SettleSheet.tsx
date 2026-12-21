import { useEffect, useMemo, useState } from 'react';
import { format, subDays } from 'date-fns';
import { Calendar, ChevronRight, Wallet, X } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { AccountSelectSheet } from '../tx/AccountSelectSheet';
import { useStore } from '../../store/useStore';
import { useUIStore } from '../../store/useUIStore';
import { formatMoney } from '../../utils/format';
import { isPendingAdvance } from '../../utils/advance';

interface SettleSheetProps {
  open: boolean;
  ids: string[];
  onClose: () => void;
  onSettled: (ids: string[], total: number) => void;
}

function DateChip({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      className={`rounded-full px-2.5 py-1.5 text-[12px] font-medium transition active:opacity-60 ${
        active
          ? 'bg-ios-blue text-white'
          : 'bg-black/[0.05] text-ios-label dark:bg-white/[0.08] dark:text-[#D1D1D6]'
      }`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/**
 * 「报销到账」底部弹窗：确认到账笔数 / 合计、到账账户与到账日期。
 * 确认后这些垫付变为已到账，合计金额加回到所选账户（不计入个人收入）。
 */
export function SettleSheet({ open, ids, onClose, onSettled }: SettleSheetProps) {
  const transactions = useStore((s) => s.transactions);
  const accounts = useStore((s) => s.accounts);
  const currency = useStore((s) => s.settings.currency);
  const showToast = useUIStore((s) => s.showToast);

  const [accountId, setAccountId] = useState('');
  const [date, setDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [picking, setPicking] = useState(false);

  const items = useMemo(
    () => transactions.filter((t) => ids.includes(t.id) && isPendingAdvance(t)),
    [transactions, ids],
  );
  const total = useMemo(
    () => Math.round(items.reduce((sum, t) => sum + t.amount, 0) * 100) / 100,
    [items],
  );

  // 每次打开重置：默认到账到银行卡，日期默认今天
  useEffect(() => {
    if (!open) return;
    const accs = useStore.getState().accounts;
    setAccountId(accs.find((a) => a.id === 'bank')?.id ?? accs[0]?.id ?? '');
    setDate(format(new Date(), 'yyyy-MM-dd'));
    setPicking(false);
  }, [open]);

  const today = format(new Date(), 'yyyy-MM-dd');
  const yesterday = format(subDays(new Date(), 1), 'yyyy-MM-dd');
  const isCustomDate = date !== today && date !== yesterday;
  const dateChipLabel = isCustomDate
    ? `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`
    : '自定义';
  const accName = accounts.find((a) => a.id === accountId)?.name ?? '请选择';

  const handleConfirm = () => {
    if (!accountId) {
      showToast('请选择到账账户', { type: 'warn' });
      return;
    }
    if (items.length === 0) return;
    const settledIds = items.map((t) => t.id);
    const batchId = useStore
      .getState()
      .settleAdvance(settledIds, { receivedAt: date, receiveAccountId: accountId });
    if (!batchId) {
      showToast('到账失败，请重试', { type: 'warn' });
      return;
    }
    try {
      if ('vibrate' in navigator) navigator.vibrate(12);
    } catch {
      /* 忽略 */
    }
    showToast(`报销已到账 ${formatMoney(total, currency)}`, {
      action: {
        label: '撤销',
        run: () => {
          useStore.getState().reopenAdvance(settledIds);
          showToast('已撤销到账，回到待报销');
        },
      },
    });
    onSettled(settledIds, total);
  };

  return (
    <>
      <Sheet open={open} onClose={onClose}>
        <div className="px-4 pb-[calc(16px+var(--safe-bottom))]">
          <div className="relative flex items-center justify-center pb-2">
            <h3 className="text-[17px] font-semibold text-ios-label dark:text-white">报销到账</h3>
            <button
              className="absolute right-0 flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.06] text-ios-secondary active:opacity-60 dark:bg-white/[0.12]"
              onClick={onClose}
              aria-label="关闭"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 汇总 */}
          <div className="rounded-card bg-ios-bg px-4 py-3 dark:bg-ios-darkcard2">
            <p className="text-[12px] text-ios-secondary">
              共 {items.length} 笔垫付 · 报销到账合计
            </p>
            <p className="mt-1 text-[30px] font-bold leading-none tracking-[-0.03em] tabular-nums text-ios-label dark:text-white">
              {formatMoney(total, currency)}
            </p>
          </div>

          {/* 到账信息 */}
          <div className="mt-3 overflow-hidden rounded-card bg-ios-bg dark:bg-ios-darkcard2">
            <button
              className="flex w-full items-center border-b-[0.5px] border-ios-separator px-4 py-3 text-left dark:border-white/10"
              onClick={() => setPicking(true)}
            >
              <Wallet className="h-[17px] w-[17px] shrink-0 text-ios-secondary" />
              <span className="ml-2.5 text-[15px] text-ios-label dark:text-white">到账账户</span>
              <span className="ml-auto max-w-[150px] truncate text-[15px] text-ios-secondary">
                {accName}
              </span>
              <ChevronRight className="ml-1 h-4 w-4 shrink-0 text-ios-tertiary" />
            </button>

            <div className="flex items-center px-4 py-2.5">
              <Calendar className="h-[17px] w-[17px] shrink-0 text-ios-secondary" />
              <span className="ml-2.5 text-[15px] text-ios-label dark:text-white">到账日期</span>
              <div className="ml-auto flex items-center gap-1.5">
                <DateChip active={date === today} onClick={() => setDate(today)}>
                  今天
                </DateChip>
                <DateChip active={date === yesterday} onClick={() => setDate(yesterday)}>
                  昨天
                </DateChip>
                <label
                  className={`relative flex cursor-pointer items-center rounded-full px-2.5 py-1.5 text-[12px] font-medium transition ${
                    isCustomDate
                      ? 'bg-ios-blue text-white'
                      : 'bg-black/[0.05] text-ios-secondary dark:bg-white/[0.08] dark:text-[#A1A1A6]'
                  }`}
                >
                  {dateChipLabel}
                  <input
                    type="date"
                    value={date}
                    max="2100-12-31"
                    aria-label="选择到账日期"
                    onChange={(e) => e.target.value && setDate(e.target.value)}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </label>
              </div>
            </div>
          </div>

          <p className="mt-2.5 px-1 text-[12px] leading-5 text-ios-secondary">
            确认后，这 {items.length} 笔垫付标记为「已到账」，合计金额加回到所选账户；不计入本月收入与支出。
          </p>

          <button
            className="mt-3 flex h-12 w-full items-center justify-center rounded-btn bg-gradient-to-br from-[#3898FF] to-[#0067E0] text-[15px] font-semibold text-white shadow-[0_10px_20px_-12px_rgba(0,100,230,0.9)] transition active:scale-[0.99] active:opacity-80 disabled:opacity-40"
            disabled={items.length === 0 || !accountId}
            onClick={handleConfirm}
          >
            确认到账
          </button>
        </div>
      </Sheet>

      <AccountSelectSheet
        open={picking}
        onClose={() => setPicking(false)}
        selectedId={accountId}
        onSelect={setAccountId}
      />
    </>
  );
}