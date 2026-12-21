import { memo, useEffect, useRef, useState } from 'react';
import { format, subDays } from 'date-fns';
import { Briefcase, Calendar, ChevronRight, Tag, Trash2, Wallet, X } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { SegmentedControl } from '../ui/SegmentedControl';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Switch } from '../ui/Switch';
import { CategoryGrid } from './CategoryGrid';
import { AccountSelectSheet } from './AccountSelectSheet';
import { Numpad } from './Numpad';
import { useStore } from '../../store/useStore';
import { useUIStore, type AddSheetState } from '../../store/useUIStore';
import { evalExpr, formatExpression, formatMoney, pressKey } from '../../utils/format';
import { budgetWarning } from '../../utils/budget';
import { TRIP_CATEGORY_IDS } from '../../utils/advance';
import { CategoryIcon } from '../../constants/icons';
import type { TxType } from '../../types';

const TYPE_OPTIONS = [
  { value: 'expense' as const, label: '支出' },
  { value: 'income' as const, label: '收入' },
  { value: 'transfer' as const, label: '转账' },
];

const TYPE_LABEL: Record<TxType, string> = {
  expense: '支出',
  income: '收入',
  transfer: '转账',
};

/** 表单受控部分：低频变更（打开 / 切类型 / 选分类 / 选账户 / 改日期） */
interface FormState {
  type: TxType;
  categoryId: string;
  accountId: string;
  toAccountId: string;
  date: string;
  /** 支出模式下是否记为「公司垫付」 */
  advance: boolean;
}

function makeForm(sheet: AddSheetState): FormState {
  const st = useStore.getState();
  const accts = st.accounts;
  if (sheet.editingId) {
    const e = st.transactions.find((t) => t.id === sheet.editingId);
    if (e) {
      return {
        type: e.type,
        categoryId: e.categoryId ?? 'food',
        accountId: e.accountId,
        toAccountId: e.toAccountId ?? accts[1]?.id ?? accts[0]?.id ?? '',
        date: e.date,
        advance: !!e.advance,
      };
    }
  }
  const presetCat = sheet.presetCategoryId
    ? st.categories.find((c) => c.id === sheet.presetCategoryId)
    : undefined;
  const presetType = presetCat?.type ?? sheet.presetType ?? 'expense';
  const presetAdvance = presetType === 'expense' && !!sheet.presetAdvance;
  return {
    type: presetType,
    categoryId:
      presetCat?.id ?? (presetAdvance ? TRIP_CATEGORY_IDS[0] : 'food'),
    accountId: accts[0]?.id ?? '',
    toAccountId: accts[1]?.id ?? accts[0]?.id ?? '',
    date: format(new Date(), 'yyyy-MM-dd'),
    advance: presetAdvance,
  };
}

function initialExprOf(sheet: AddSheetState): string {
  if (!sheet.editingId) return '';
  const e = useStore.getState().transactions.find((t) => t.id === sheet.editingId);
  return e ? String(e.amount) : '';
}

/**
 * 金额键盘区：表达式状态完全内聚在本组件。
 * 输入数字 / 删除 / 加减时父组件零重渲染，仅本区域的金额显示与键盘更新，
 * 这是「连续快速输入全程 60fps」的关键。
 */
const AmountPad = memo(function AmountPad({
  active,
  categoryName,
  categoryIcon,
  categoryColor,
  accountName,
  typeLabel,
  initialExpr,
  resetKey,
  saveLabel,
  onSave,
}: {
  active: boolean;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  accountName: string;
  typeLabel: string;
  initialExpr: string;
  /** 每次打开变化的对象引用，用于重置表达式 */
  resetKey: unknown;
  saveLabel: string;
  onSave: (amount: number) => void;
}) {
  const [expr, setExpr] = useState(initialExpr);
  const currency = useStore((s) => s.settings.currency);

  // 打开 / 切换编辑对象时重置表达式
  useEffect(() => {
    setExpr(initialExpr);
  }, [resetKey, initialExpr]);

  const amount = evalExpr(expr);
  const canSave = amount > 0 && amount <= 99999999;
  const hasOperator = expr.includes('+') || expr.includes('-');

  // 桌面端：面板打开时支持实体键盘直接输入（焦点在输入框内时不拦截）
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return;

      const k = e.key;
      if (/^[0-9]$/.test(k) || k === '.' || k === '+' || k === '-') {
        e.preventDefault();
        setExpr((x) => pressKey(x, k));
      } else if (k === 'Backspace') {
        e.preventDefault();
        setExpr((x) => pressKey(x, 'del'));
      } else if (k === 'Enter') {
        e.preventDefault();
        if (canSave) onSave(amount);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, canSave, amount, onSave]);

  return (
    <div className="border-t-[0.5px] border-ios-separator bg-white dark:border-white/10 dark:bg-ios-darkcard">
      <div className="px-5 pt-3">
        {/* 分类 / 账户上下文 */}
        <div className="flex items-center justify-between">
          <div className="flex min-w-0 items-center gap-1.5">
            {typeLabel === '转账' ? (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ios-secondary text-[10px] font-semibold text-white">
                ⇄
              </span>
            ) : (
              <span
                className="flex h-5 w-5 items-center justify-center rounded-full"
                style={{ backgroundColor: categoryColor }}
              >
                <CategoryIcon name={categoryIcon} className="h-3 w-3 text-white" />
              </span>
            )}
            <span className="truncate text-[13px] font-medium text-ios-label dark:text-white">
              {categoryName}
            </span>
            <span className="truncate text-[11px] text-ios-tertiary">· {accountName}</span>
          </div>
          <span className="ml-2 shrink-0 rounded-full bg-black/[0.05] px-2 py-0.5 text-[10px] font-medium text-ios-secondary dark:bg-white/[0.08]">
            {typeLabel}
          </span>
        </div>

        {/* 金额主展示 */}
        <div className="mt-1 flex items-baseline justify-end gap-1.5">
          <span className="text-[17px] font-semibold text-ios-tertiary">{currency}</span>
          <span className="max-w-[270px] truncate text-[34px] font-bold leading-none tracking-[-0.03em] tabular-nums text-ios-label dark:text-white">
            {formatExpression(expr) || '0'}
          </span>
        </div>
        <div className="mt-0.5 h-4 text-right text-[12px] text-ios-secondary">
          {hasOperator ? `= ${formatMoney(amount, currency)}` : ''}
        </div>
      </div>

      <Numpad
        expr={expr}
        onChange={setExpr}
        onSave={() => onSave(amount)}
        saveDisabled={!canSave}
        saveLabel={saveLabel}
      />
    </div>
  );
});

/** 日期快捷选项 */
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
 * 「记一笔」底部面板：支出 / 收入 / 转账三种模式。
 *
 * 性能设计：
 * - 面板 keepMounted 常驻（首次打开或空闲后预热），开关只做 CSS 过渡动画；
 * - 表单在渲染期一次性派生（addSheet 变化时单次 commit），打开时主线程立刻空闲；
 * - 金额输入状态内聚在 AmountPad，备注 / 标签为非受控输入——输入全程零父级重渲染。
 */
export function AddTransactionSheet() {
  const addSheet = useUIStore((s) => s.addSheet);
  const closeAdd = useUIStore((s) => s.closeAdd);
  const openAdd = useUIStore((s) => s.openAdd);
  const showToast = useUIStore((s) => s.showToast);
  const accounts = useStore((s) => s.accounts);
  const categories = useStore((s) => s.categories);
  const editing = useStore((s) =>
    addSheet.editingId ? s.transactions.find((t) => t.id === addSheet.editingId) : undefined,
  );

  const open = addSheet.open;

  /**
   * 预热：首次打开或页面空闲 1.8s 后常驻挂载。
   * 之后每次打开 / 关闭只播放动画，不再重新挂载整棵面板树。
   */
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    if (open) {
      setWarm(true);
      return;
    }
    const t = window.setTimeout(() => setWarm(true), 1800);
    return () => window.clearTimeout(t);
  }, [open]);

  // 渲染期派生：addSheet 变化（打开 / 关闭 / 切换编辑对象）时同步重置表单，
  // 整个打开流程只产生一次 commit，动画开始前主线程即已空闲
  const [lastSheet, setLastSheet] = useState(addSheet);
  const [form, setForm] = useState<FormState>(() => makeForm(addSheet));
  if (addSheet !== lastSheet) {
    setLastSheet(addSheet);
    setForm(makeForm(addSheet));
  }

  // 备注 / 标签为非受控输入（打字零重渲染），打开时按编辑对象同步值
  const noteRef = useRef<HTMLInputElement>(null);
  const tagsRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const st = useStore.getState();
    const e = addSheet.editingId
      ? st.transactions.find((t) => t.id === addSheet.editingId)
      : undefined;
    if (noteRef.current) noteRef.current.value = e?.note ?? '';
    if (tagsRef.current) tagsRef.current.value = e ? e.tags.join('，') : '';
  }, [addSheet]);

  const [picking, setPicking] = useState<null | 'account' | 'from' | 'to'>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const accName = (id: string) => accounts.find((a) => a.id === id)?.name ?? '请选择';
  const category =
    form.type === 'transfer'
      ? undefined
      : categories.find((c) => c.id === form.categoryId);
  const categoryName = form.type === 'transfer' ? '转账' : (category?.name ?? '');

  // 切换类型时，把分类重置为该类型下的第一个分类，避免残留无效 categoryId
  const switchType = (v: TxType) => {
    setForm((f) => ({
      ...f,
      type: v,
      // 公司垫付只适用于支出，切换到收入 / 转账时自动关闭
      advance: v === 'expense' ? f.advance : false,
      categoryId:
        v === 'transfer'
          ? f.categoryId
          : (useStore.getState().categories.find((c) => c.type === v)?.id ?? 'food'),
    }));
  };

  const handleSave = (rawAmount: number) => {
    const amount = Math.round(rawAmount * 100) / 100;
    if (!(amount > 0) || amount > 99999999) {
      showToast('请输入有效金额', { type: 'warn' });
      return;
    }
    if (!form.accountId) {
      showToast('请先添加一个账户', { type: 'warn' });
      return;
    }
    if (form.type === 'transfer' && !form.toAccountId) {
      showToast('请选择转入账户', { type: 'warn' });
      return;
    }
    if (form.type === 'transfer' && form.accountId === form.toAccountId) {
      showToast('转出与转入不能是同一账户', { type: 'warn' });
      return;
    }
    // 已到账的垫付不允许在记账面板里直接改动
    if (editing?.advance?.status === 'reimbursed') {
      showToast('已到账的垫付请先撤销到账后再修改', { type: 'warn' });
      closeAdd();
      return;
    }
    const tags = (tagsRef.current?.value ?? '')
      .split(/[,，\s]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const isAdvance = form.type === 'expense' && form.advance;
    const base = {
      type: form.type,
      amount,
      categoryId: form.type === 'transfer' ? null : form.categoryId,
      accountId: form.accountId,
      toAccountId: form.type === 'transfer' ? form.toAccountId : null,
      date: form.date,
      note: (noteRef.current?.value ?? '').trim(),
      tags,
      // 普通个人支出不带 advance；编辑时关闭开关会清空垫付标记
      advance: isAdvance ? { status: 'pending' as const } : undefined,
    };

    const s = useStore.getState();
    try {
      if ('vibrate' in navigator) navigator.vibrate(12);
    } catch {
      /* 忽略 */
    }
    if (editing) {
      const wasAdvance = !!editing.advance;
      s.updateTransaction(editing.id, base);
      if (wasAdvance && !isAdvance) showToast('已转为个人支出');
      else if (!wasAdvance && isAdvance) showToast('已记入待报销');
      else showToast('已更新');
    } else {
      s.addTransaction(base);
      // 保存后检测预算：公司垫付不占用个人预算，不触发提醒
      const warn = isAdvance
        ? null
        : budgetWarning(useStore.getState().transactions, s.budget, base, s.categories);
      // 连续记账：Toast 上提供「再记一笔」，沿用当前类型、分类与垫付开关
      showToast(warn ? `已保存，${warn}` : isAdvance ? '已记入待报销' : '已保存', {
        type: warn ? 'warn' : 'success',
        action: {
          label: '再记一笔',
          run: () =>
            openAdd({
              presetType: form.type,
              categoryId: form.type === 'transfer' ? undefined : form.categoryId,
              presetAdvance: form.type === 'expense' ? form.advance : false,
            }),
        },
      });
    }
    closeAdd();
  };

  const handleDelete = () => {
    if (!editing) return;
    const removed = useStore.getState().deleteTransaction(editing.id);
    showToast('已删除', {
      action: {
        label: '撤销',
        run: () => {
          if (removed) useStore.getState().restoreTransactions([removed]);
        },
      },
    });
    closeAdd();
  };

  const today = format(new Date(), 'yyyy-MM-dd');
  const yesterday = format(subDays(new Date(), 1), 'yyyy-MM-dd');
  const isCustomDate = form.date !== today && form.date !== yesterday;
  const dateChipLabel = isCustomDate
    ? `${Number(form.date.slice(5, 7))}/${Number(form.date.slice(8, 10))}`
    : '自定义';

  return (
    <>
      <Sheet
        open={open}
        onClose={closeAdd}
        keepMounted={warm}
        className="flex max-h-[var(--sheet-max-h)] flex-col"
      >
        {/* 头部：类型切换 + 关闭 */}
        <div className="flex items-center gap-3 px-4 pb-1">
          <SegmentedControl
            options={TYPE_OPTIONS}
            value={form.type}
            onChange={switchType}
            className="flex-1"
          />
          <button
            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.06] text-ios-secondary transition active:scale-95 active:opacity-60 dark:bg-white/[0.12]"
            onClick={closeAdd}
            aria-label="关闭"
          >
            <X className="h-4 w-4" strokeWidth={2.4} />
          </button>
        </div>

        <div className="scroll-contain min-h-0 flex-1 overflow-y-auto px-4 pb-1">
          {form.type === 'transfer' ? (
            <div className="mt-1 overflow-hidden rounded-card bg-ios-bg dark:bg-ios-darkcard2">
              <button
                className="flex w-full items-center justify-between border-b-[0.5px] border-ios-separator px-4 py-3 dark:border-white/10"
                onClick={() => setPicking('from')}
              >
                <span className="text-[15px] text-ios-label dark:text-white">转出账户</span>
                <span className="flex items-center text-[15px] text-ios-secondary">
                  {accName(form.accountId)}
                  <ChevronRight className="ml-1 h-4 w-4 opacity-40" />
                </span>
              </button>
              <button
                className="flex w-full items-center justify-between px-4 py-3"
                onClick={() => setPicking('to')}
              >
                <span className="text-[15px] text-ios-label dark:text-white">转入账户</span>
                <span className="flex items-center text-[15px] text-ios-secondary">
                  {accName(form.toAccountId)}
                  <ChevronRight className="ml-1 h-4 w-4 opacity-40" />
                </span>
              </button>
            </div>
          ) : (
            <CategoryGrid
              type={form.type}
              value={form.categoryId}
              onChange={(id) => setForm((f) => ({ ...f, categoryId: id }))}
            />
          )}

          {/* 明细信息：账户 / 日期 / 备注 / 标签 */}
          <div className="mt-2 overflow-hidden rounded-card bg-ios-bg dark:bg-ios-darkcard2">
            {form.type !== 'transfer' && (
              <button
                className="flex w-full items-center border-b-[0.5px] border-ios-separator px-4 py-2.5 text-left dark:border-white/10"
                onClick={() => setPicking('account')}
              >
                <Wallet className="h-[17px] w-[17px] shrink-0 text-ios-secondary" />
                <span className="ml-2.5 text-[15px] text-ios-label dark:text-white">账户</span>
                <span className="ml-auto max-w-[150px] truncate text-[15px] text-ios-secondary">
                  {accName(form.accountId)}
                </span>
                <ChevronRight className="ml-1 h-4 w-4 shrink-0 text-ios-tertiary" />
              </button>
            )}

            {/* 公司垫付：仅支出显示，不计入个人支出 / 预算 */}
            {form.type === 'expense' && (
              <div className="flex items-center border-b-[0.5px] border-ios-separator px-4 py-2 dark:border-white/10">
                <Briefcase className="h-[17px] w-[17px] shrink-0 text-ios-secondary" />
                <span className="ml-2.5 text-[15px] text-ios-label dark:text-white">
                  公司垫付
                </span>
                <span className="ml-2 text-[11px] text-ios-tertiary">不计入个人收支</span>
                <span className="ml-auto">
                  <Switch
                    checked={form.advance}
                    onChange={(v) => setForm((f) => ({ ...f, advance: v }))}
                    disabled={editing?.advance?.status === 'reimbursed'}
                  />
                </span>
              </div>
            )}

            <div className="flex items-center border-b-[0.5px] border-ios-separator px-4 py-2.5 dark:border-white/10">
              <Calendar className="h-[17px] w-[17px] shrink-0 text-ios-secondary" />
              <span className="ml-2.5 text-[15px] text-ios-label dark:text-white">日期</span>
              <div className="ml-auto flex items-center gap-1.5">
                <DateChip
                  active={form.date === today}
                  onClick={() => setForm((f) => ({ ...f, date: today }))}
                >
                  今天
                </DateChip>
                <DateChip
                  active={form.date === yesterday}
                  onClick={() => setForm((f) => ({ ...f, date: yesterday }))}
                >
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
                    value={form.date}
                    max="2100-12-31"
                    aria-label="选择日期"
                    onChange={(e) =>
                      e.target.value && setForm((f) => ({ ...f, date: e.target.value }))
                    }
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center border-b-[0.5px] border-ios-separator px-4 py-2.5 dark:border-white/10">
              <input
                ref={noteRef}
                placeholder="添加备注…"
                maxLength={50}
                className="min-h-[30px] w-full bg-transparent text-[15px] text-ios-label outline-none placeholder:text-ios-tertiary dark:text-white"
              />
            </div>
            <div className="flex items-center px-4 py-2.5">
              <Tag className="h-[17px] w-[17px] shrink-0 text-ios-secondary" />
              <input
                ref={tagsRef}
                placeholder="标签，用逗号分隔"
                maxLength={50}
                className="ml-2.5 min-h-[30px] w-full bg-transparent text-[15px] text-ios-label outline-none placeholder:text-ios-tertiary dark:text-white"
              />
            </div>
          </div>

          {/* 编辑模式提供删除入口 */}
          {editing && (
            <button
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-btn bg-ios-red/10 py-2.5 text-[14px] font-medium text-ios-red active:opacity-60"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="h-4 w-4" /> 删除这笔交易
            </button>
          )}
        </div>

        {/* 金额展示 + 数字键盘（状态内聚，输入零父级重渲染） */}
        <AmountPad
          active={open && picking === null && !confirmDelete}
          categoryName={categoryName}
          categoryIcon={category?.icon ?? 'other'}
          categoryColor={category?.color ?? '#8E8E93'}
          accountName={
            form.type === 'transfer'
              ? `${accName(form.accountId)} → ${accName(form.toAccountId)}`
              : accName(form.accountId)
          }
          typeLabel={
            form.type === 'expense' && form.advance
              ? '支出 · 垫付'
              : TYPE_LABEL[form.type]
          }
          initialExpr={initialExprOf(addSheet)}
          resetKey={addSheet}
          saveLabel={editing ? '更新' : '保存'}
          onSave={handleSave}
        />
      </Sheet>

      {/* 账户选择（普通收支的账户 / 转出 / 转入） */}
      <AccountSelectSheet
        open={picking !== null}
        onClose={() => setPicking(null)}
        selectedId={picking === 'to' ? form.toAccountId : form.accountId}
        disabledId={
          picking === 'to' ? form.accountId : picking === 'from' ? form.toAccountId : null
        }
        onSelect={(id) =>
          picking === 'to'
            ? setForm((f) => ({ ...f, toAccountId: id }))
            : setForm((f) => ({ ...f, accountId: id }))
        }
      />

      <ConfirmDialog
        open={confirmDelete}
        title="删除这笔交易？"
        message="删除后可从 Toast 中撤销。"
        confirmText="删除"
        destructive
        onConfirm={handleDelete}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  );
}
