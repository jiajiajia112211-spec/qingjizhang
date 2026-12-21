import { useMemo, useState } from 'react';
import { CircleCheckBig, HandCoins, Plus, Undo2 } from 'lucide-react';
import { Page } from '../components/layout/Page';
import { EmptyState } from '../components/ui/EmptyState';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { SwipeableRow } from '../components/ui/SwipeableRow';
import { AdvanceRow } from '../components/reimburse/AdvanceRow';
import { SettleSheet } from '../components/reimburse/SettleSheet';
import { AdvanceDetailSheet } from '../components/reimburse/AdvanceDetailSheet';
import { CategoryIcon } from '../constants/icons';
import { useStore } from '../store/useStore';
import { useUIStore } from '../store/useUIStore';
import { formatMoney } from '../utils/format';
import {
  advanceSummary,
  groupPendingAdvances,
  groupReimbursedAdvances,
} from '../utils/advance';
import type { Transaction } from '../types';

type View = 'pending' | 'reimbursed';

/** 垫付快捷入口：覆盖出差最常见的三类费用，点按直接带分类进入记账面板 */
const QUICK_ADVANCE = [
  { categoryId: 'trip-taxi', label: '出差打车', icon: 'taxi', color: '#FF9500' },
  { categoryId: 'trip-hotel', label: '出差住宿', icon: 'hotel', color: '#5E5CE6' },
  { categoryId: 'trip-train', label: '出差高铁', icon: 'train', color: '#30B0C7' },
] as const;

/**
 * 报销页：出差垫付（打车 / 住宿 / 高铁）单独记账。
 * 待报销 -> 标记到账（金额加回到到账账户）-> 已到账；支持撤销到账。
 * 垫付不进入个人收支统计与预算。
 */
export function ReimbursePage() {
  const transactions = useStore((s) => s.transactions);
  const accounts = useStore((s) => s.accounts);
  const currency = useStore((s) => s.settings.currency);
  const openAdd = useUIStore((s) => s.openAdd);
  const showToast = useUIStore((s) => s.showToast);

  const [view, setView] = useState<View>('pending');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [settleIds, setSettleIds] = useState<string[] | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [confirmReopenIds, setConfirmReopenIds] = useState<string[] | null>(null);

  const summary = useMemo(() => advanceSummary(transactions), [transactions]);
  const pendingGroups = useMemo(() => groupPendingAdvances(transactions), [transactions]);
  const reimbursedGroups = useMemo(
    () => groupReimbursedAdvances(transactions, accounts),
    [transactions, accounts],
  );

  const pendingIds = useMemo(
    () => pendingGroups.flatMap((g) => g.items.map((t) => t.id)),
    [pendingGroups],
  );
  const reimbursedIds = useMemo(
    () => reimbursedGroups.flatMap((g) => g.items.map((t) => t.id)),
    [reimbursedGroups],
  );

  const currentGroups = view === 'pending' ? pendingGroups : reimbursedGroups;
  const currentIds = view === 'pending' ? pendingIds : reimbursedIds;
  const visibleSelected = useMemo(
    () => selectedIds.filter((id) => currentIds.includes(id)),
    [selectedIds, currentIds],
  );
  const allSelected = currentIds.length > 0 && visibleSelected.length === currentIds.length;
  const selectedTotal = useMemo(
    () =>
      Math.round(
        transactions
          .filter((t) => visibleSelected.includes(t.id))
          .reduce((sum, t) => sum + t.amount, 0) * 100,
      ) / 100,
    [transactions, visibleSelected],
  );
  const detailTx = detailId ? (transactions.find((t) => t.id === detailId) ?? null) : null;
  const totalAdvanceCount = summary.pendingCount + summary.reimbursedCount;

  const exitSelection = () => {
    setSelectionMode(false);
    setSelectedIds([]);
  };
  const enterSelection = (initialId?: string) => {
    setSelectionMode(true);
    setSelectedIds(initialId ? [initialId] : []);
  };
  const toggle = (tx: Transaction) =>
    setSelectedIds((ids) =>
      ids.includes(tx.id) ? ids.filter((i) => i !== tx.id) : [...ids, tx.id],
    );
  const toggleAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(currentIds);
  };
  const switchView = (v: View) => {
    setView(v);
    exitSelection();
  };

  const handleDelete = (tx: Transaction) => {
    const removed = useStore.getState().deleteTransaction(tx.id);
    if (!removed) return;
    showToast('已删除 1 笔垫付', {
      action: {
        label: '撤销',
        run: () => useStore.getState().restoreTransactions([removed]),
      },
    });
  };

  const reopenWithToast = (ids: string[]) => {
    useStore.getState().reopenAdvance(ids);
    setSelectionMode(false);
    setSelectedIds([]);
    setDetailId(null);
    showToast(ids.length > 1 ? `已撤销 ${ids.length} 笔到账` : '已撤销到账，回到待报销');
  };

  const openAdvance = (categoryId?: string) => {
    openAdd({
      presetType: 'expense',
      presetAdvance: true,
      ...(categoryId ? { categoryId } : {}),
    });
  };

  return (
    <Page title="报销" large tabPadding>
      <div className="space-y-3 px-4">
        {/* ===== 待报销汇总主卡 ===== */}
        <section className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#3898FF] via-[#1E74F0] to-[#4E46D8] p-5 text-white shadow-hero">
          <div className="pointer-events-none absolute -right-12 -top-20 h-48 w-48 rounded-full bg-white/[0.10]" />
          <div className="pointer-events-none absolute -bottom-24 -left-14 h-48 w-48 rounded-full bg-white/[0.07]" />

          <div className="relative">
            <div className="flex items-center justify-between text-[12px] text-white/75">
              <span>待报销</span>
              <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
                共 {summary.pendingCount} 笔
              </span>
            </div>

            <p className="mt-2.5 text-[36px] font-bold leading-[1.12] tracking-[-0.035em] tabular-nums">
              {formatMoney(summary.pendingTotal, currency)}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-white/[0.13] px-3 py-2 backdrop-blur-sm">
                <p className="text-[11px] text-white/70">本月垫付</p>
                <p className="mt-0.5 text-[15px] font-semibold tabular-nums">
                  {formatMoney(summary.monthAdvance, currency)}
                </p>
              </div>
              <div className="rounded-2xl bg-white/[0.13] px-3 py-2 backdrop-blur-sm">
                <p className="text-[11px] text-white/70">累计已到账</p>
                <p className="mt-0.5 text-[15px] font-semibold tabular-nums">
                  {formatMoney(summary.receivedTotal, currency)}
                </p>
              </div>
            </div>

            <p className="mt-3 border-t border-white/15 pt-2.5 text-[11px] leading-4 text-white/70">
              公司垫付不计入个人支出与预算，报销到账不计入个人收入
            </p>
          </div>
        </section>

        {/* ===== 垫付记账主入口：主按钮 + 出差三类快捷入口 ===== */}
        <section
          aria-label="记一笔垫付"
          className="rounded-card bg-white p-3 shadow-card dark:bg-ios-darkcard"
        >
          <button
            type="button"
            className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[15px] bg-gradient-to-br from-[#3898FF] to-[#0067E0] text-[16px] font-semibold text-white shadow-[0_10px_22px_-12px_rgba(0,100,230,0.95)] transition active:scale-[0.985] active:opacity-90"
            onClick={() => openAdvance()}
          >
            <Plus className="h-[18px] w-[18px]" strokeWidth={2.6} />
            记一笔垫付
          </button>

          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {QUICK_ADVANCE.map((q) => (
              <button
                key={q.categoryId}
                type="button"
                className="flex h-11 items-center justify-center gap-1.5 rounded-[12px] bg-ios-bg text-[13px] font-medium text-ios-label transition active:scale-[0.97] active:opacity-70 dark:bg-ios-darkcard2 dark:text-white"
                onClick={() => openAdvance(q.categoryId)}
              >
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                  style={{ backgroundColor: `${q.color}1F`, color: q.color }}
                >
                  <CategoryIcon name={q.icon} className="h-3 w-3" strokeWidth={2.3} />
                </span>
                {q.label}
              </button>
            ))}
          </div>
        </section>

        {/* ===== 视图切换 ===== */}
        <SegmentedControl<View>
          options={[
            { value: 'pending', label: '待报销' },
            { value: 'reimbursed', label: '已到账' },
          ]}
          value={view}
          onChange={switchView}
        />

        {/* ===== 选择工具条 / 提示 ===== */}
        {currentGroups.length > 0 && (
          selectionMode ? (
            <div className="flex items-center justify-between rounded-card bg-white px-4 py-2.5 shadow-card dark:bg-ios-darkcard">
              <button
                className="text-[15px] font-medium text-ios-blue active:opacity-60"
                onClick={toggleAll}
              >
                {allSelected ? '全不选' : '全选'}
              </button>
              <span className="text-[14px] font-semibold text-ios-label dark:text-white">
                已选 {visibleSelected.length} 项
              </span>
              <button
                className="text-[14px] text-ios-secondary active:opacity-60"
                onClick={exitSelection}
              >
                取消
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between px-1">
              <p className="text-[11px] text-ios-tertiary">
                {view === 'pending'
                  ? `共 ${currentIds.length} 笔待报销 · 点「确认到账」完成报销`
                  : `共 ${currentIds.length} 笔已到账 · 长按任意记录可多选`}
              </p>
              <button
                className="text-[13px] font-medium text-ios-blue active:opacity-60"
                onClick={() => enterSelection()}
              >
                选择
              </button>
            </div>
          )
        )}

        {/* ===== 列表 ===== */}
        {currentGroups.length === 0 ? (
          view === 'pending' ? (
            <div className="rounded-card bg-white shadow-card dark:bg-ios-darkcard">
              <EmptyState
                icon={HandCoins}
                title={totalAdvanceCount === 0 ? '还没有垫付记录' : '没有待报销的垫付了'}
                subtitle={
                  totalAdvanceCount === 0
                    ? '点上方「记一笔垫付」，出差打车、住宿、高铁先记在这里，回公司报销到账后一键核销'
                    : `已到账 ${summary.reimbursedCount} 笔，可在「已到账」查看`
                }
                action={
                  totalAdvanceCount === 0
                    ? undefined
                    : { label: '查看已到账', onClick: () => switchView('reimbursed') }
                }
              />
            </div>
          ) : (
            <div className="rounded-card bg-white shadow-card dark:bg-ios-darkcard">
              <EmptyState
                icon={HandCoins}
                title="还没有报销到账记录"
                subtitle={
                  summary.pendingCount > 0
                    ? '待报销的垫付确认到账后，会出现在这里'
                    : '先记一笔垫付，确认到账后会出现在这里'
                }
                action={
                  summary.pendingCount > 0
                    ? { label: '查看待报销', onClick: () => switchView('pending') }
                    : undefined
                }
              />
            </div>
          )
        ) : (
          <div className="space-y-1">
            {currentGroups.map((g) => (
              <section key={g.key}>
                <header className="flex items-baseline justify-between gap-2 px-5 pb-1.5 pt-2">
                  <span className="shrink-0 text-[12px] font-semibold tracking-wide text-ios-secondary">
                    {g.label}
                  </span>
                  <span className="min-w-0 truncate text-right text-[11px] tabular-nums text-ios-tertiary">
                    {g.meta ? `${g.meta} · ` : ''}
                    {view === 'pending' ? '合计 ' : '到账 '}
                    {formatMoney(g.total, currency)}
                  </span>
                </header>
                <div className="overflow-hidden rounded-card bg-white shadow-card dark:bg-ios-darkcard">
                  {g.items.map((tx) => {
                    const row = (
                      <AdvanceRow
                        tx={tx}
                        mode={view}
                        selectionMode={selectionMode}
                        selected={visibleSelected.includes(tx.id)}
                        onToggle={() => toggle(tx)}
                        onLongPress={() => {
                          if (!selectionMode) enterSelection(tx.id);
                        }}
                        onSettle={() => setSettleIds([tx.id])}
                        onClick={() => {
                          if (selectionMode) {
                            toggle(tx);
                          } else if (view === 'pending') {
                            openAdd({ editingId: tx.id });
                          } else {
                            setDetailId(tx.id);
                          }
                        }}
                      />
                    );
                    return (
                      <div
                        key={tx.id}
                        className="border-b-[0.5px] border-ios-separator last:border-0 dark:border-white/[0.12]"
                      >
                        {view === 'pending' ? (
                          <SwipeableRow
                            disabled={selectionMode}
                            onEdit={() => openAdd({ editingId: tx.id })}
                            onDelete={() => handleDelete(tx)}
                          >
                            {row}
                          </SwipeableRow>
                        ) : (
                          row
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}

        {/* 多选时为底部操作条留出空间 */}
        {selectionMode && currentGroups.length > 0 && <div className="h-12" aria-hidden />}
      </div>

      {/* ===== 多选底部操作条 ===== */}
      {selectionMode && currentGroups.length > 0 && (
        <div className="fixed bottom-[var(--selection-bar-bottom)] left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 px-4">
          {view === 'pending' ? (
            <button
              className="flex h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-gradient-to-br from-[#3898FF] to-[#0067E0] text-[15px] font-semibold text-white shadow-xl transition active:scale-[0.99] disabled:opacity-40"
              disabled={visibleSelected.length === 0}
              onClick={() => setSettleIds(visibleSelected)}
            >
              <CircleCheckBig className="h-4 w-4" />
              标记到账
              {visibleSelected.length > 0
                ? ` · ${formatMoney(selectedTotal, currency)}`
                : ''}
            </button>
          ) : (
            <button
              className="flex h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-[#1C1C1E] text-[15px] font-semibold text-white shadow-xl transition active:scale-[0.99] disabled:opacity-40 dark:bg-[#2C2C2E]"
              disabled={visibleSelected.length === 0}
              onClick={() => setConfirmReopenIds(visibleSelected)}
            >
              <Undo2 className="h-4 w-4" />
              撤销到账
              {visibleSelected.length > 0 ? ` · ${visibleSelected.length} 笔` : ''}
            </button>
          )}
        </div>
      )}

      {/* 到账确认弹窗 */}
      <SettleSheet
        open={settleIds !== null}
        ids={settleIds ?? []}
        onClose={() => setSettleIds(null)}
        onSettled={() => {
          exitSelection();
          setSettleIds(null);
        }}
      />

      {/* 已到账详情 */}
      <AdvanceDetailSheet
        tx={detailTx}
        onClose={() => setDetailId(null)}
        onUndo={(id) => {
          setDetailId(null);
          setConfirmReopenIds([id]);
        }}
      />

      {/* 撤销到账二次确认 */}
      <ConfirmDialog
        open={confirmReopenIds !== null && confirmReopenIds.length > 0}
        title={
          confirmReopenIds && confirmReopenIds.length > 1
            ? `撤销 ${confirmReopenIds.length} 笔到账？`
            : '撤销到账？'
        }
        message="撤销后，到账金额会从对应账户余额中扣回，记录回到「待报销」。"
        confirmText="撤销到账"
        onConfirm={() => {
          if (confirmReopenIds) reopenWithToast(confirmReopenIds);
        }}
        onClose={() => setConfirmReopenIds(null)}
      />
    </Page>
  );
}