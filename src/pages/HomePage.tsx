import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { startOfMonth, getDaysInMonth } from 'date-fns';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronRight,
  HandCoins,
  Settings,
  Target,
  Wallet,
} from 'lucide-react';
import { Page } from '../components/layout/Page';
import { EmptyState } from '../components/ui/EmptyState';
import { ProgressBar } from '../components/ui/ProgressBar';
import { TransactionList } from '../components/tx/TransactionList';
import { useStore } from '../store/useStore';
import { useUIStore } from '../store/useUIStore';
import { accountBalances } from '../utils/balance';
import { formatMoney, formatMoneyShort } from '../utils/format';
import { budgetColor, budgetStatus } from '../utils/budget';
import { groupByDay, monthStats, sortTxnsDesc } from '../utils/tx';
import { advanceSummary, personalTransactions } from '../utils/advance';
import { CategoryIcon } from '../constants/icons';
import type { Transaction } from '../types';

/** 首页快捷记账入口：常见支出分类 + 转账 */
const QUICK_ACTIONS = [
  { key: 'food', label: '餐饮', icon: 'food', color: '#FF9500', categoryId: 'food' },
  { key: 'transport', label: '交通', icon: 'transport', color: '#007AFF', categoryId: 'transport' },
  { key: 'shopping', label: '购物', icon: 'shopping', color: '#FF2D55', categoryId: 'shopping' },
  { key: 'fun', label: '娱乐', icon: 'fun', color: '#AF52DE', categoryId: 'fun' },
  { key: 'transfer', label: '转账', icon: 'transfer', color: '#34C759', categoryId: null },
] as const;

/** 首页：本月概览、快捷记账、预算、账户与最近交易 */
export function HomePage() {
  const navigate = useNavigate();
  const openAdd = useUIStore((s) => s.openAdd);
  const showToast = useUIStore((s) => s.showToast);
  const transactions = useStore((s) => s.transactions);
  const accounts = useStore((s) => s.accounts);
  const budget = useStore((s) => s.budget);
  const currency = useStore((s) => s.settings.currency);

  // 个人账本不含公司垫付；垫付与到账单独在「报销」页统计
  const personal = useMemo(() => personalTransactions(transactions), [transactions]);
  const advance = useMemo(() => advanceSummary(transactions), [transactions]);
  const stats = useMemo(() => monthStats(personal, startOfMonth(new Date())), [personal]);
  const recent = useMemo(() => sortTxnsDesc(personal).slice(0, 6), [personal]);
  const recentGroups = useMemo(() => groupByDay(recent), [recent]);

  const balances = useMemo(
    () => accountBalances(transactions, accounts),
    [transactions, accounts],
  );
  const total = useMemo(
    () =>
      Math.round(accounts.reduce((sum, a) => sum + (balances[a.id] ?? 0), 0) * 100) / 100,
    [accounts, balances],
  );

  const spent = stats.expense;
  const status = budgetStatus(spent, budget.monthlyTotal);
  const ringColor = status === 'none' ? '#007AFF' : budgetColor(status);
  const ratio = budget.monthlyTotal > 0 ? spent / budget.monthlyTotal : 0;
  const daysLeft = Math.max(getDaysInMonth(new Date()) - new Date().getDate() + 1, 1);
  const now = new Date();

  const handleDelete = (tx: Transaction) => {
    const removed = useStore.getState().deleteTransaction(tx.id);
    if (!removed) return;
    showToast('已删除 1 笔交易', {
      action: {
        label: '撤销',
        run: () => useStore.getState().restoreTransactions([removed]),
      },
    });
  };

  return (
    <Page
      title="轻记账"
      large
      tabPadding
      right={
        <button
          className="flex h-11 w-11 items-center justify-center rounded-full text-ios-label transition active:scale-95 active:opacity-60 dark:text-white"
          onClick={() => navigate('/settings')}
          aria-label="设置"
        >
          <Settings className="h-[20px] w-[20px]" strokeWidth={2} />
        </button>
      }
    >
      <div className="space-y-3.5 px-4">
        {/* ===== 本月概览（品牌渐变主卡） ===== */}
        <section className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#3898FF] via-[#1E74F0] to-[#4E46D8] p-5 text-white shadow-hero">
          <div className="pointer-events-none absolute -right-12 -top-20 h-48 w-48 rounded-full bg-white/[0.10]" />
          <div className="pointer-events-none absolute -bottom-24 -left-14 h-48 w-48 rounded-full bg-white/[0.07]" />

          <div className="relative">
            <div className="flex items-center justify-between text-[12px] text-white/75">
              <span>
                本月结余 · {now.getFullYear()}年{now.getMonth() + 1}月
              </span>
              <button
                className="flex items-center gap-0.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur active:opacity-70"
                onClick={() => navigate('/stats')}
              >
                统计 <ChevronRight className="h-3 w-3" />
              </button>
            </div>

            <p className="mt-2.5 text-[36px] font-bold leading-[1.12] tracking-[-0.035em] tabular-nums">
              {formatMoney(stats.balance, currency)}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-white/[0.13] px-3 py-2 backdrop-blur-sm">
                <p className="flex items-center gap-1 text-[11px] text-white/70">
                  <ArrowDownLeft className="h-3 w-3" /> 本月收入
                </p>
                <p className="mt-0.5 text-[15px] font-semibold tabular-nums">
                  +{formatMoney(stats.income, currency)}
                </p>
              </div>
              <div className="rounded-2xl bg-white/[0.13] px-3 py-2 backdrop-blur-sm">
                <p className="flex items-center gap-1 text-[11px] text-white/70">
                  <ArrowUpRight className="h-3 w-3" /> 本月支出
                </p>
                <p className="mt-0.5 text-[15px] font-semibold tabular-nums">
                  -{formatMoney(stats.expense, currency)}
                </p>
              </div>
            </div>

            <button
              className="mt-3 flex w-full items-center justify-between border-t border-white/15 pt-2.5 text-[12px] text-white/70 active:opacity-70"
              onClick={() => navigate('/accounts')}
            >
              <span>
                总资产 <span className="font-semibold text-white">{formatMoney(total, currency)}</span>
              </span>
              <span className="flex items-center gap-0.5">
                账户管理 <ChevronRight className="h-3 w-3" />
              </span>
            </button>
          </div>
        </section>

        {/* ===== 快捷记账 ===== */}
        <section className="grid grid-cols-5 gap-1 rounded-card bg-white px-2 py-3 shadow-card dark:bg-ios-darkcard">
          {QUICK_ACTIONS.map((q) => (
            <button
              key={q.key}
              className="flex flex-col items-center gap-1.5 rounded-btn py-1 transition active:scale-95 active:opacity-70"
              onClick={() =>
                q.categoryId
                  ? openAdd({ categoryId: q.categoryId })
                  : openAdd({ presetType: 'transfer' })
              }
            >
              <span
                className="flex h-11 w-11 items-center justify-center rounded-[14px]"
                style={{ backgroundColor: `${q.color}1F`, color: q.color }}
              >
                {q.key === 'transfer' ? (
                  <ArrowLeftRight className="h-5 w-5" strokeWidth={2.1} />
                ) : (
                  <CategoryIcon name={q.icon} className="h-5 w-5" strokeWidth={2.1} />
                )}
              </span>
              <span className="text-[11px] font-medium text-ios-label dark:text-[#D1D1D6]">
                {q.label}
              </span>
            </button>
          ))}
        </section>

        {/* ===== 待报销入口（仅在有出差垫付时显示） ===== */}
        {advance.pendingCount > 0 && (
          <button
            className="flex w-full items-center gap-3 rounded-card bg-white px-4 py-3 text-left shadow-card transition active:scale-[0.99] dark:bg-ios-darkcard"
            onClick={() => navigate('/reimburse')}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ios-orange/10 text-ios-orange dark:bg-ios-orange/20">
              <HandCoins className="h-[18px] w-[18px]" strokeWidth={2.1} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-medium text-ios-label dark:text-white">
                待报销
              </span>
              <span className="mt-0.5 block text-[11px] text-ios-secondary">
                {advance.pendingCount} 笔公司垫付 · 点击查看
              </span>
            </span>
            <span className="shrink-0 text-[16px] font-semibold tabular-nums text-ios-label dark:text-white">
              {formatMoney(advance.pendingTotal, currency)}
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-ios-tertiary" />
          </button>
        )}

        {/* ===== 预算 ===== */}
        <button
          className="w-full rounded-card bg-white p-4 text-left shadow-card transition active:scale-[0.99] dark:bg-ios-darkcard"
          onClick={() => navigate('/budget')}
        >
          {budget.monthlyTotal > 0 ? (
            <>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[15px] font-semibold text-ios-label dark:text-white">
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded-full"
                    style={{ backgroundColor: `${ringColor}1F`, color: ringColor }}
                  >
                    <Target className="h-3.5 w-3.5" />
                  </span>
                  本月预算
                </span>
                <span className="text-[11px] text-ios-secondary">剩 {daysLeft} 天</span>
              </div>

              <div className="mt-3 flex items-baseline justify-between">
                <span
                  className="text-[24px] font-bold leading-none tracking-tight tabular-nums"
                  style={{ color: status === 'over' ? '#FF3B30' : undefined }}
                >
                  {Math.round(ratio * 100)}%
                </span>
                <span className="text-[12px] tabular-nums text-ios-secondary">
                  {formatMoney(spent, currency)} / {formatMoney(budget.monthlyTotal, currency)}
                </span>
              </div>

              <ProgressBar progress={ratio} color={ringColor} className="mt-2.5 h-2" />

              <div className="mt-1.5 flex items-center justify-between text-[11px]">
                <span
                  className={
                    status === 'over'
                      ? 'text-ios-red'
                      : status === 'warn'
                        ? 'text-ios-orange'
                        : 'text-ios-secondary'
                  }
                >
                  {status === 'over'
                    ? `已超支 ${formatMoney(spent - budget.monthlyTotal, currency)}`
                    : status === 'warn'
                      ? '接近预算上限'
                      : '预算充足'}
                </span>
                <span className="text-ios-secondary">
                  剩余 {formatMoney(Math.max(budget.monthlyTotal - spent, 0), currency)}
                </span>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-ios-blue dark:bg-ios-blue/15">
                <Target className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-ios-label dark:text-white">
                  设置月度预算
                </span>
                <span className="mt-0.5 block text-[12px] text-ios-secondary">
                  给本月消费设个上限，超支前及时提醒
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-ios-tertiary" />
            </div>
          )}
        </button>

        {/* ===== 账户 ===== */}
        {accounts.length > 0 && (
          <section>
            <div className="flex items-baseline justify-between px-1 pb-1.5">
              <h2 className="text-[19px] font-bold tracking-[-0.01em] text-ios-label dark:text-white">
                账户
              </h2>
              <button
                className="flex items-center text-[13px] font-medium text-ios-blue active:opacity-60"
                onClick={() => navigate('/accounts')}
              >
                管理 <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="snap-row no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
              {accounts.map((a) => {
                const balance = balances[a.id] ?? 0;
                return (
                  <button
                    key={a.id}
                    className="w-[122px] shrink-0 rounded-card bg-white p-3 text-left shadow-card transition active:scale-[0.97] dark:bg-ios-darkcard"
                    onClick={() => navigate('/accounts')}
                  >
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-full"
                      style={{ backgroundColor: a.color }}
                    >
                      <CategoryIcon name={a.icon} className="h-[18px] w-[18px] text-white" />
                    </span>
                    <span className="mt-2 block truncate text-[11px] text-ios-secondary">
                      {a.name}
                    </span>
                    <span
                      className={`mt-0.5 block truncate text-[14px] font-semibold tabular-nums ${
                        balance < 0 ? 'text-ios-red' : 'text-ios-label dark:text-white'
                      }`}
                    >
                      {formatMoneyShort(balance, currency)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* ===== 最近交易 ===== */}
        <section>
          {personal.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title={
                transactions.length > 0 ? '还没有个人收支记录' : '还没有账目'
              }
              subtitle={
                transactions.length > personal.length
                  ? '出差垫付已单独记录在「报销」页'
                  : '点击下方「+」记下第一笔，一切从这里开始'
              }
              action={{ label: '记一笔', onClick: () => openAdd() }}
            />
          ) : (
            <>
              <div className="flex items-baseline justify-between px-1 pb-0.5 pt-0.5">
                <h2 className="text-[19px] font-bold tracking-[-0.01em] text-ios-label dark:text-white">
                  最近交易
                </h2>
                <button
                  className="flex items-center text-[13px] font-medium text-ios-blue active:opacity-60"
                  onClick={() => navigate('/transactions')}
                >
                  全部 <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <TransactionList
                groups={recentGroups}
                onClick={(tx) => openAdd({ editingId: tx.id })}
                onEdit={(tx) => openAdd({ editingId: tx.id })}
                onDelete={handleDelete}
              />
            </>
          )}
        </section>
      </div>
    </Page>
  );
}
