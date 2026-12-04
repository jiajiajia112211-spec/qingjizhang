import { useMemo, useState } from 'react';
import { getDaysInMonth, startOfMonth } from 'date-fns';
import { Plus, Target } from 'lucide-react';
import { Page } from '../components/layout/Page';
import { Sheet } from '../components/ui/Sheet';
import { ProgressRing } from '../components/ui/ProgressRing';
import { ProgressBar } from '../components/ui/ProgressBar';
import { AmountSheet } from '../components/tx/AmountSheet';
import { useStore } from '../store/useStore';
import { budgetColor, budgetStatus, categorySpend, totalSpend } from '../utils/budget';
import { formatMoney } from '../utils/format';
import { CategoryIcon } from '../constants/icons';

/** 预算页：总预算环形进度 + 分类预算列表（点击编辑，超支红色预警） */
export function BudgetPage() {
  const transactions = useStore((s) => s.transactions);
  const categories = useStore((s) => s.categories);
  const budget = useStore((s) => s.budget);
  const currency = useStore((s) => s.settings.currency);

  const month = startOfMonth(new Date());
  const spent = useMemo(() => totalSpend(transactions, month), [transactions, month]);

  const [totalSheetOpen, setTotalSheetOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<{ id: string; name: string } | null>(null);
  const [addingCat, setAddingCat] = useState(false);

  const status = budgetStatus(spent, budget.monthlyTotal);
  const ratio = budget.monthlyTotal > 0 ? spent / budget.monthlyTotal : 0;
  // 月末倒计时与日均可用
  const today = new Date().getDate();
  const daysLeft = Math.max(getDaysInMonth(month) - today + 1, 1);
  const remaining = Math.max(budget.monthlyTotal - spent, 0);
  const dailyAvailable = budget.monthlyTotal > 0 ? remaining / daysLeft : 0;

  // 已设预算的分类 + 各自的支出进度
  const catBudgets = Object.entries(budget.categoryBudgets)
    .map(([id, limit]) => ({
      id,
      limit,
      name: categories.find((c) => c.id === id)?.name ?? '未知分类',
      icon: categories.find((c) => c.id === id)?.icon ?? 'other',
      color: categories.find((c) => c.id === id)?.color ?? '#8E8E93',
      spent: categorySpend(transactions, id, month),
    }))
    .sort((a, b) => b.spent / b.limit - a.spent / a.limit);

  // 还没设预算的支出分类（用于「添加」）
  const unBudgeted = categories.filter(
    (c) => c.type === 'expense' && !(c.id in budget.categoryBudgets),
  );

  return (
    <Page title="预算" large back>
      <div className="space-y-3.5 px-4">
        {/* 总预算 */}
        <div className="rounded-card bg-white p-5 shadow-card dark:bg-ios-darkcard">
          {budget.monthlyTotal > 0 ? (
            <div className="flex items-center gap-5">
              <ProgressRing size={112} stroke={11} progress={ratio} color={budgetColor(status)}>
                <span className="text-[10px] text-ios-secondary">本月已用</span>
                <span className="text-[25px] font-bold leading-tight tracking-tight tabular-nums text-ios-label dark:text-white">
                  {Math.round(ratio * 100)}%
                </span>
              </ProgressRing>

              <div className="min-w-0 flex-1">
                <p className="text-[12px] text-ios-secondary">
                  {status === 'over' ? '本月已超支' : '本月剩余可用'}
                </p>
                <p
                  className={`mt-0.5 truncate text-[25px] font-bold tracking-tight tabular-nums ${
                    status === 'over' ? 'text-ios-red' : 'text-ios-label dark:text-white'
                  }`}
                >
                  {status === 'over'
                    ? formatMoney(spent - budget.monthlyTotal, currency)
                    : formatMoney(remaining, currency)}
                </p>
                <p className="mt-1 text-[11px] tabular-nums text-ios-secondary">
                  已支出 {formatMoney(spent, currency)} / {formatMoney(budget.monthlyTotal, currency)}
                </p>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-ios-bg px-2 py-1 text-[10px] text-ios-secondary dark:bg-ios-darkcard2">
                    剩 {daysLeft} 天
                  </span>
                  <span className="rounded-full bg-ios-bg px-2 py-1 text-[10px] text-ios-secondary dark:bg-ios-darkcard2">
                    日均可用 {formatMoney(Math.max(dailyAvailable, 0), currency)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center py-3">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-50 dark:bg-ios-blue/15">
                <Target className="h-8 w-8 text-ios-blue" strokeWidth={1.6} />
              </div>
              <p className="mt-3 text-[16px] font-semibold text-ios-label dark:text-white">
                还没有设置总预算
              </p>
              <p className="mt-1 text-[12px] text-ios-secondary">设置每月支出上限，掌握花钱节奏</p>
            </div>
          )}

          <button
            className={`mt-4 h-10 w-full rounded-btn text-[14px] font-semibold transition active:scale-[0.99] ${
              budget.monthlyTotal > 0
                ? 'bg-ios-blue/[0.09] text-ios-blue dark:bg-ios-blue/[0.16]'
                : 'bg-gradient-to-br from-[#3898FF] to-[#0067E0] text-white shadow-[0_8px_18px_-10px_rgba(0,100,230,0.9)]'
            }`}
            onClick={() => setTotalSheetOpen(true)}
          >
            {budget.monthlyTotal > 0 ? '调整总预算' : '设置总预算'}
          </button>
        </div>

        {/* 分类预算 */}
        <div>
          <div className="flex items-baseline justify-between px-1 pb-1.5 pt-1">
            <h2 className="text-[19px] font-bold tracking-[-0.01em] text-ios-label dark:text-white">
              分类预算
            </h2>
            <span className="text-[11px] text-ios-secondary">点击可修改</span>
          </div>

          <div className="overflow-hidden rounded-card bg-white shadow-card dark:bg-ios-darkcard">
            {catBudgets.length === 0 ? (
              <div className="px-4 py-7 text-center">
                <p className="text-[14px] font-medium text-ios-label dark:text-white">
                  还没有分类预算
                </p>
                <p className="mt-1 text-[12px] text-ios-secondary">
                  为餐饮、购物等常用分类单独设限，更容易控住开销
                </p>
                {unBudgeted.length > 0 && (
                  <button
                    className="mt-3 rounded-full bg-ios-blue/[0.09] px-4 py-1.5 text-[12px] font-semibold text-ios-blue active:opacity-70"
                    onClick={() => setAddingCat(true)}
                  >
                    添加分类预算
                  </button>
                )}
              </div>
            ) : (
              <>
                {catBudgets.map((cb) => {
                  const st = budgetStatus(cb.spent, cb.limit);
                  const r = cb.limit > 0 ? cb.spent / cb.limit : 0;
                  return (
                    <button
                      key={cb.id}
                      className="flex w-full items-start gap-3 border-b-[0.5px] border-ios-separator px-4 py-3 text-left last:border-0 active:bg-black/[0.025] dark:border-white/[0.12] dark:active:bg-white/[0.04]"
                      onClick={() => setEditingCat({ id: cb.id, name: cb.name })}
                    >
                      <span
                        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                        style={{ backgroundColor: cb.color }}
                      >
                        <CategoryIcon
                          name={cb.icon}
                          className="h-[18px] w-[18px] text-white"
                          strokeWidth={2.2}
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between">
                          <span className="text-[14px] font-medium text-ios-label dark:text-white">
                            {cb.name}
                          </span>
                          <span
                            className={`text-[13px] font-semibold tabular-nums ${
                              st === 'over' ? 'text-ios-red' : 'text-ios-label dark:text-white'
                            }`}
                          >
                            {formatMoney(cb.spent, currency)}
                            <span className="font-normal text-ios-secondary">
                              {' '}
                              / {formatMoney(cb.limit, currency)}
                            </span>
                          </span>
                        </div>
                        <ProgressBar progress={r} color={budgetColor(st)} className="mt-2" />
                        <div className="mt-1 flex items-center justify-between text-[10px]">
                          <span
                            className={
                              st === 'over'
                                ? 'text-ios-red'
                                : st === 'warn'
                                  ? 'text-ios-orange'
                                  : 'text-ios-secondary'
                            }
                          >
                            {st === 'over'
                              ? `已超支 ${formatMoney(cb.spent - cb.limit, currency)}`
                              : st === 'warn'
                                ? `即将超支，剩 ${formatMoney(cb.limit - cb.spent, currency)}`
                                : `剩余 ${formatMoney(cb.limit - cb.spent, currency)}`}
                          </span>
                          <span className="tabular-nums text-ios-tertiary">
                            {Math.round(r * 100)}%
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}

                {unBudgeted.length > 0 && (
                  <button
                    className="flex w-full items-center justify-center gap-1.5 py-3 text-[13px] font-medium text-ios-blue active:opacity-60"
                    onClick={() => setAddingCat(true)}
                  >
                    <Plus className="h-4 w-4" /> 添加分类预算
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        <p className="px-2 text-[11px] leading-5 text-ios-secondary">
          预算仅统计本月支出，转账不计入。接近上限会变为橙色，超支后变为红色。
        </p>
      </div>

      {/* 总预算编辑 */}
      <AmountSheet
        open={totalSheetOpen}
        title="每月总预算"
        initial={budget.monthlyTotal > 0 ? String(budget.monthlyTotal) : ''}
        onClose={() => setTotalSheetOpen(false)}
        onConfirm={(v) => useStore.getState().setTotalBudget(v)}
      />

      {/* 分类预算编辑（编辑态提供清除） */}
      <AmountSheet
        open={editingCat !== null}
        title={`「${editingCat?.name ?? ''}」每月预算`}
        initial={editingCat ? String(budget.categoryBudgets[editingCat.id] ?? '') : ''}
        allowClear={editingCat ? (budget.categoryBudgets[editingCat.id] ?? 0) > 0 : false}
        onClose={() => setEditingCat(null)}
        onConfirm={(v) => editingCat && useStore.getState().setCategoryBudget(editingCat.id, v)}
      />

      {/* 添加分类预算：选择分类 */}
      <Sheet open={addingCat} onClose={() => setAddingCat(false)}>
        <div className="pb-safe">
          <h3 className="pb-2 text-center text-[17px] font-semibold text-ios-label dark:text-white">
            添加分类预算
          </h3>
          <div className="scroll-contain max-h-[60vh] overflow-y-auto px-3 pb-4">
            {unBudgeted.map((c) => (
              <button
                key={c.id}
                className="flex w-full items-center gap-3 rounded-btn px-2 py-3 text-left active:bg-black/5 dark:active:bg-white/10"
                onClick={() => {
                  setEditingCat({ id: c.id, name: c.name });
                  setAddingCat(false);
                }}
              >
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full"
                  style={{ backgroundColor: c.color }}
                >
                  <CategoryIcon name={c.icon} className="h-4 w-4 text-white" />
                </span>
                <span className="flex-1 text-[15px] text-ios-label dark:text-white">{c.name}</span>
                <Plus className="h-4 w-4 text-ios-tertiary" />
              </button>
            ))}
          </div>
        </div>
      </Sheet>
    </Page>
  );
}
