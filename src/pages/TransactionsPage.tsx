import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { endOfMonth, format, parseISO } from 'date-fns';
import { ReceiptText, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { Page } from '../components/layout/Page';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FilterSheet } from '../components/tx/FilterSheet';
import { TransactionList } from '../components/tx/TransactionList';
import { useStore } from '../store/useStore';
import { useUIStore } from '../store/useUIStore';
import {
  EMPTY_FILTER,
  countActiveFilters,
  filterTransactions,
  groupByDay,
} from '../utils/tx';
import { formatMoney } from '../utils/format';
import { personalTransactions } from '../utils/advance';
import type { DeletedItem, Transaction, TxFilter } from '../types';

/** 从统计页跳转而来时，用 URL 参数初始化筛选 */
function initialFilter(params: URLSearchParams): TxFilter {
  const category = params.get('category');
  const month = params.get('month'); // yyyy-MM
  let from: string | null = null;
  let to: string | null = null;
  if (month) {
    const d = parseISO(`${month}-01`);
    from = format(d, 'yyyy-MM-dd');
    to = format(endOfMonth(d), 'yyyy-MM-dd');
  }
  return {
    ...EMPTY_FILTER,
    categoryIds: category ? [category] : [],
    from,
    to,
  };
}

/** 明细页：搜索 + 多维筛选 + 按日分组 + 左滑编辑删除 + 长按多选 */
export function TransactionsPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const transactions = useStore((s) => s.transactions);
  // 明细页是个人账本：公司垫付与报销到账单独在「报销」页管理
  const personalTxns = useMemo(() => personalTransactions(transactions), [transactions]);
  const categories = useStore((s) => s.categories);
  const accounts = useStore((s) => s.accounts);
  const currency = useStore((s) => s.settings.currency);
  const openAdd = useUIStore((s) => s.openAdd);
  const showToast = useUIStore((s) => s.showToast);

  const [keyword, setKeyword] = useState('');
  const [filter, setFilter] = useState<TxFilter>(() => initialFilter(params));
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmBatch, setConfirmBatch] = useState(false);

  const activeCount = countActiveFilters(filter);
  const searchKey = params.toString();

  // 浏览器前进/后退或外部链接改变查询参数时，同步筛选条件
  useEffect(() => {
    setFilter(initialFilter(params));
    setKeyword('');
    setSelectionMode(false);
    setSelectedIds([]);
  }, [searchKey]);

  const groups = useMemo(() => {
    const filtered = filterTransactions(
      personalTxns,
      { ...filter, keyword },
      categories,
      accounts,
    );
    return groupByDay(filtered);
  }, [personalTxns, filter, keyword, categories, accounts]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    let count = 0;
    for (const g of groups) {
      income += g.income;
      expense += g.expense;
      count += g.items.length;
    }
    return { income, expense, balance: income - expense, count };
  }, [groups]);

  // ---- 多选 ----
  const enterSelection = () => {
    setSelectionMode(true);
    setSelectedIds([]);
  };
  const exitSelection = () => {
    setSelectionMode(false);
    setSelectedIds([]);
  };
  const toggle = (tx: Transaction) =>
    setSelectedIds((ids) =>
      ids.includes(tx.id) ? ids.filter((i) => i !== tx.id) : [...ids, tx.id],
    );
  const allIds = groups.flatMap((g) => g.items.map((t) => t.id));
  const allSelected = allIds.length > 0 && selectedIds.length === allIds.length;

  // ---- 删除（带撤销 Toast）----
  const deleteWithUndo = (items: DeletedItem[]) => {
    if (items.length === 0) return;
    showToast(items.length === 1 ? '已删除 1 笔交易' : `已删除 ${items.length} 笔交易`, {
      action: {
        label: '撤销',
        run: () => useStore.getState().restoreTransactions(items),
      },
    });
  };

  const deleteSingle = (tx: Transaction) => {
    const removed = useStore.getState().deleteTransaction(tx.id);
    if (removed) deleteWithUndo([removed]);
  };

  const deleteSelected = () => {
    const removed = useStore.getState().deleteTransactions(selectedIds);
    exitSelection();
    deleteWithUndo(removed);
  };

  // ---- 已选筛选条件（chips）----
  const chips = useMemo(() => {
    const out: Array<{ key: string; label: string; remove: () => void }> = [];
    const catName = (id: string) =>
      categories.find((c) => c.id === id)?.name ?? id;
    const accName = (id: string) =>
      accounts.find((a) => a.id === id)?.name ?? id;

    if (filter.type !== 'all') {
      const label = { expense: '支出', income: '收入', transfer: '转账' }[filter.type];
      out.push({
        key: 'type',
        label,
        remove: () => setFilter((f) => ({ ...f, type: 'all' })),
      });
    }
    for (const id of filter.categoryIds) {
      out.push({
        key: `c-${id}`,
        label: catName(id),
        remove: () =>
          setFilter((f) => ({ ...f, categoryIds: f.categoryIds.filter((x) => x !== id) })),
      });
    }
    for (const id of filter.accountIds) {
      out.push({
        key: `a-${id}`,
        label: accName(id),
        remove: () =>
          setFilter((f) => ({ ...f, accountIds: f.accountIds.filter((x) => x !== id) })),
      });
    }
    if (filter.minAmount !== null || filter.maxAmount !== null) {
      const label =
        filter.minAmount !== null && filter.maxAmount !== null
          ? `¥${filter.minAmount} - ¥${filter.maxAmount}`
          : filter.minAmount !== null
            ? `≥ ¥${filter.minAmount}`
            : `≤ ¥${filter.maxAmount}`;
      out.push({
        key: 'amount',
        label,
        remove: () => setFilter((f) => ({ ...f, minAmount: null, maxAmount: null })),
      });
    }
    if (filter.from || filter.to) {
      out.push({
        key: 'date',
        label: `${filter.from?.slice(5).replace('-', '/') ?? '开始'} - ${
          filter.to?.slice(5).replace('-', '/') ?? '现在'
        }`,
        remove: () => setFilter((f) => ({ ...f, from: null, to: null })),
      });
    }
    return out;
  }, [filter, categories, accounts]);

  const clearAllFilters = () => {
    setFilter(EMPTY_FILTER);
    setKeyword('');
  };

  return (
    <Page
      title="明细"
      large
      tabPadding
      right={
        personalTxns.length > 0 ? (
          <button
            className="px-2 text-[15px] font-medium text-ios-blue active:opacity-60"
            onClick={() => (selectionMode ? exitSelection() : enterSelection())}
          >
            {selectionMode ? '取消' : '选择'}
          </button>
        ) : undefined
      }
    >
      {selectionMode ? (
        /* 多选模式工具条 */
        <div className="mx-4 mb-2 flex items-center justify-between rounded-card bg-white px-4 py-2.5 shadow-card dark:bg-ios-darkcard">
          <button
            className="text-[15px] font-medium text-ios-blue active:opacity-60"
            onClick={() =>
              setSelectedIds(allSelected ? [] : allIds)
            }
          >
            {allSelected ? '全不选' : '全选'}
          </button>
          <span className="text-[14px] font-semibold text-ios-label dark:text-white">
            已选 {selectedIds.length} 项
          </span>
        </div>
      ) : (
        <>
          {/* 搜索 + 筛选 */}
          <div className="flex gap-2 px-4 pb-2">
            <div className="flex h-10 flex-1 items-center gap-2 rounded-[12px] bg-white px-3 shadow-card dark:bg-ios-darkcard2">
              <Search className="h-4 w-4 shrink-0 text-ios-tertiary" />
              <input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="搜索备注 / 标签 / 分类"
                aria-label="搜索交易"
                className="min-w-0 flex-1 bg-transparent text-[15px] text-ios-label outline-none placeholder:text-ios-tertiary dark:text-white"
              />
              {keyword && (
                <button
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-black/[0.06] text-ios-secondary active:opacity-60 dark:bg-white/10"
                  onClick={() => setKeyword('')}
                  aria-label="清空搜索"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              className={`relative flex h-10 w-11 items-center justify-center rounded-[12px] shadow-card transition active:scale-95 ${
                activeCount > 0
                  ? 'bg-ios-blue text-white'
                  : 'bg-white text-ios-label dark:bg-ios-darkcard2 dark:text-white'
              }`}
              onClick={() => setFilterOpen(true)}
              aria-label="筛选"
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" />
              {activeCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-ios-red px-1 text-[10px] font-semibold text-white ring-2 ring-ios-bg dark:ring-ios-darkbg">
                  {activeCount}
                </span>
              )}
            </button>
          </div>

          {/* 已选筛选条件 */}
          {chips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 px-4 pb-2">
              {chips.map((c) => (
                <button
                  key={c.key}
                  className="flex items-center gap-1 rounded-full bg-ios-blue/[0.10] py-1 pl-2.5 pr-1.5 text-[11px] font-medium text-ios-blue active:opacity-60 dark:bg-ios-blue/[0.18]"
                  onClick={c.remove}
                >
                  {c.label}
                  <X className="h-3 w-3 opacity-70" />
                </button>
              ))}
              <button
                className="px-1 text-[11px] text-ios-secondary underline-offset-2 active:opacity-60"
                onClick={clearAllFilters}
              >
                清除全部
              </button>
            </div>
          )}

          {/* 汇总 */}
          {totals.count > 0 && (
            <div className="mx-4 mb-1 flex items-center rounded-card bg-white px-4 py-2.5 shadow-card dark:bg-ios-darkcard">
              <SummaryCell label="收入" value={formatMoney(totals.income, currency)} className="text-ios-green" />
              <div className="mx-3 h-7 w-px bg-ios-separator dark:bg-white/10" />
              <SummaryCell label="支出" value={formatMoney(totals.expense, currency)} className="text-ios-label dark:text-white" />
              <div className="mx-3 h-7 w-px bg-ios-separator dark:bg-white/10" />
              <SummaryCell
                label="结余"
                value={formatMoney(totals.balance, currency)}
                className={totals.balance < 0 ? 'text-ios-red' : 'text-ios-label dark:text-white'}
              />
            </div>
          )}

          {totals.count > 0 && (
            <p className="px-5 pb-0.5 text-[11px] text-ios-tertiary">
              共 {totals.count} 笔 · 长按任意交易可批量选择
            </p>
          )}
        </>
      )}

      {/* 列表 */}
      {groups.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title={personalTxns.length === 0 ? '暂无交易记录' : '没有符合条件的交易'}
          subtitle={
            personalTxns.length === 0
              ? transactions.length > personalTxns.length
                ? '出差垫付已单独记录在「报销」页'
                : '从首页或底部「+」记下第一笔吧'
              : '试试调整搜索关键词或筛选条件'
          }
          action={
            personalTxns.length === 0
              ? transactions.length > personalTxns.length
                ? { label: '查看报销', onClick: () => navigate('/reimburse') }
                : { label: '记一笔', onClick: () => openAdd() }
              : { label: '清除筛选', onClick: clearAllFilters }
          }
        />
      ) : (
        <TransactionList
          groups={groups}
          selectionMode={selectionMode}
          selectedIds={selectedIds}
          onToggle={toggle}
          onLongPress={(tx) => {
            if (!selectionMode) {
              setSelectionMode(true);
              setSelectedIds([tx.id]);
            }
          }}
          onClick={(tx) => (selectionMode ? toggle(tx) : openAdd({ editingId: tx.id }))}
          onEdit={(tx) => openAdd({ editingId: tx.id })}
          onDelete={deleteSingle}
          stickyHeaders
        />
      )}

      {/* 多选时给底部操作条留出空间，避免遮挡最后一条 */}
      {selectionMode && <div className="h-12" aria-hidden />}

      {/* 多选删除：底部操作条 */}
      {selectionMode && (
        <div className="fixed bottom-[var(--selection-bar-bottom)] left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 px-4">
          <button
            className="flex h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-[#1C1C1E] text-[15px] font-semibold text-white shadow-xl transition active:scale-[0.99] disabled:opacity-40 dark:bg-[#2C2C2E]"
            disabled={selectedIds.length === 0}
            onClick={() => setConfirmBatch(true)}
          >
            <Trash2 className="h-4 w-4" />
            {selectedIds.length > 0 ? `删除 ${selectedIds.length} 笔` : '删除'}
          </button>
        </div>
      )}

      <FilterSheet
        open={filterOpen}
        value={filter}
        onChange={(f) => {
          setFilter(f);
          // 重置为默认筛选时，同步清空搜索关键词
          if (JSON.stringify(f) === JSON.stringify(EMPTY_FILTER)) setKeyword('');
        }}
        onClose={() => setFilterOpen(false)}
      />

      <ConfirmDialog
        open={confirmBatch}
        title={`删除 ${selectedIds.length} 笔交易？`}
        message="删除后可在 Toast 中撤销。"
        confirmText="删除"
        destructive
        onConfirm={deleteSelected}
        onClose={() => setConfirmBatch(false)}
      />
    </Page>
  );
}

function SummaryCell({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className: string;
}) {
  return (
    <div className="min-w-0 flex-1">
      <p className="text-[10px] text-ios-secondary">{label}</p>
      <p className={`mt-0.5 truncate text-[13px] font-semibold tabular-nums ${className}`}>
        {value}
      </p>
    </div>
  );
}
